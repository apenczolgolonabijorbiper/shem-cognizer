import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { pathToFileURL, fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { temporary, configAt, initialize, ingest, cli } from "./helpers.mjs";
import { HostBinding } from "../src/host.mjs";
import { Driver } from "../src/driver.mjs";
import { InferenceAdapter } from "../src/inference.mjs";
import { StateStore } from "../src/state.mjs";
import { loadConfig, scopeOf } from "../src/config.mjs";
import { hash, identity } from "../src/util.mjs";
import { processJSON } from "../src/process.mjs";

function pending(t) {
  const c = configAt(temporary(t));
  c.host.checkpoint = {
    url: "https://store.invalid/chelm-session",
    token_env: "SHEM_SAVE_TOKEN",
  };
  const scope = scopeOf(c),
    store = new StateStore(c.state_dir, scope);
  const publication = {
    submission_id: "shem-" + randomUUID(),
    request_ids: [],
    projection: { retained: true },
  };
  const s = {
    schema_version: 1,
    scope,
    invocation_id: randomUUID(),
    phase: "checkpoint_pending",
    queue: "cognitive",
    work: { work_id: randomUUID(), attempt: 1 },
    receipt: { status: "committed", head: "local-host-commit" },
    deadline: Date.now() - 1000,
    tool_calls: 99,
    checkpoint: {
      runtime_id: "synthetic-runtime",
      generation: 1,
      publication,
      digest: hash(JSON.stringify(publication)),
    },
  };
  store.save(s);
  const saved = {
    state: "durably-saved",
    runtime_id: s.checkpoint.runtime_id,
    generation: 1,
    revision: 1,
    ...publication,
    identity: s.checkpoint.digest,
    sha256: "a".repeat(64),
    checkpoint_id: "b".repeat(64),
  };
  const host = {
    checkpointEnabled: true,
    session: async (operation, input) => {
      assert.equal(operation, "save");
      assert.deepEqual(input, publication);
      return { state: "durably-saved", receipt: saved };
    },
    call() {
      assert.fail("host work must not be repeated");
    },
  };
  const driver = new Driver({
    config: c,
    host,
    scope,
    store,
    inference: {
      next() {
        assert.fail("inference replay");
      },
    },
  });
  return { c, s, store, driver, host, saved };
}

test("checkpoint recovery retains frozen save identity after elapsed/tool budgets and never replays work", async (t) => {
  const { driver, store, saved } = pending(t);
  assert.equal((await driver.resume()).persistence, "durably-saved");
  assert.deepEqual(store.read().durable_checkpoint, saved);
  assert.equal((await driver.resume()).receipt.head, "local-host-commit");
});

for (const field of [
  "identity",
  "runtime_id",
  "generation",
  "submission_id",
  "projection",
  "request_ids",
  "sha256",
])
  test(`checkpoint refuses a mismatched ${field} receipt and retains local completion`, async (t) => {
    const { driver, store, saved } = pending(t);
    saved[field] =
      field === "generation"
        ? 2
        : field === "request_ids"
          ? ["unrelated-input"]
          : "wrong";
    await assert.rejects(driver.resume(), /checkpoint_receipt_mismatch/);
    assert.equal(store.read().phase, "checkpoint_pending");
    assert.equal(store.read().durable_checkpoint, undefined);
    assert.equal(driver.report().persistence, "checkpoint-pending");
    assert.equal(store.read().receipt.status, "committed");
    await assert.rejects(driver.abandon(), /reconcile_before_abandon/);
    await assert.rejects(driver.renew(), /reconcile_before_renew/);
  });

test("checkpoint changed frozen publication refuses before session I/O", async (t) => {
  const { driver, store, s, host } = pending(t);
  s.checkpoint.publication.projection = { changed: true };
  store.save(s);
  host.session = () => assert.fail("changed save issued");
  await assert.rejects(driver.resume(), /checkpoint_submission_changed/);
});

test("checkpoint configuration isolates credentials, owner transport and endpoint roles", (t) => {
  const c = configAt(temporary(t)),
    file = path.join(c.state_dir, "../config.json");
  c.host.root = "/verified-host";
  c.host.runtime = "/private-runtime";
  c.host.checkpoint = {
    url: "https://store.invalid/chelm-session",
    token_env: "SHEM_SAVE_TOKEN",
  };
  const load = () => {
    fs.writeFileSync(file, JSON.stringify(c));
    return loadConfig(file);
  };
  assert(load());
  c.inference.env_names = ["SHEM_SAVE_TOKEN"];
  assert.throws(load, /checkpoint_credential_disclosure_forbidden/);
  delete c.inference.env_names;
  c.inference = {
    kind: "openai",
    base_url: c.host.checkpoint.url,
    model: "x",
    mode: "structured_text",
    stream: false,
  };
  // Endpoint reuse must be rejected even when there are no optional MCP peers.
  assert.throws(load, /checkpoint_endpoint_roles_conflict/);
  c.inference.base_url = "https://model.invalid/v1";
  c.host.transport = "stdio";
  c.host.command = "node";
  c.host.args = [];
  assert.throws(load, /config_invalid/);
  c.host.transport = "cli";
  c.host.checkpoint.url = "http://remote.invalid/chelm-session";
  assert.throws(load, /https_required/);
  c.host.checkpoint.url = "https://user:secret@store.invalid/chelm-session";
  assert.throws(load, /url_credentials_forbidden/);
});

const enabled =
  !!process.env.SHEM_CHELM_ROOT && !!process.env.SHEM_HARNESS_ROOT;
async function fixture(t) {
  const base = temporary(t),
    c = configAt(base);
  c.limits = { ...c.limits, request_ms: 60000 };
  initialize(c);
  const checkpoint = cli(c, [
    "checkpoint",
    "create",
    "--output",
    path.join(base, "initial.json"),
  ]);
  const expected = Object.fromEntries(
    [
      "host_version",
      "host_code_sha256",
      "harness_version",
      "harness_manifest_sha256",
    ].map((k) => [k, checkpoint.manifest[k]]),
  );
  const imported = async (file) =>
    import(pathToFileURL(path.join(c.host.root, file)));
  const { DurableSessions } = await imported("lib/durable-session.mjs");
  const { FileSessionStore } = await imported(
    "integration/local-session/file-store.mjs",
  );
  const { sessionHandler } = await imported(
    "integration/local-session/transport.mjs",
  );
  const coordinator = new DurableSessions(
    new FileSessionStore(path.join(base, "store")),
    {
      runtime_id: checkpoint.manifest.runtime_id,
      principal: "synthetic-owner",
      expected,
      max_checkpoint_bytes: 8 * 1024 * 1024,
    },
  );
  const token = "synthetic-save-" + randomUUID();
  const handler = sessionHandler(async (r) =>
    r.headers.get("authorization") === "Bearer " + token ? coordinator : null,
  );
  const faults = {
    losePublish: false,
    loseStatus: false,
    statusRuntime: null,
    uploads: 0,
    publications: 0,
  };
  const server = http.createServer(async (req, res) => {
    try {
      let text = "";
      for await (const chunk of req) text += chunk;
      const { operation } = JSON.parse(text);
      if (operation === "upload") faults.uploads++;
      if (operation === "publish") faults.publications++;
      const response = await handler(
        new Request("http://localhost" + req.url, {
          method: req.method,
          headers: req.headers,
          body: text,
        }),
      );
      const body = await response.text();
      if (
        (operation === "publish" && faults.losePublish) ||
        (operation === "status" && faults.loseStatus)
      ) {
        faults.losePublish = false;
        faults.loseStatus = false;
        req.socket.destroy();
        return;
      }
      let payload = body;
      if (operation === "status" && faults.statusRuntime) {
        const changed = JSON.parse(body);
        changed.value.runtime_id = faults.statusRuntime;
        payload = JSON.stringify(changed);
      }
      res.writeHead(response.status, {
        "content-type": "application/json",
        connection: "close",
      });
      res.end(payload);
    } catch {
      res.writeHead(503, { connection: "close" });
      res.end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => new Promise((r) => server.close(r)));
  const url = `http://127.0.0.1:${server.address().port}/chelm-session`;
  const rawSession = (op, input = {}) =>
    processJSON(
      process.execPath,
      [
        path.join(c.host.root, "bin/chelm.mjs"),
        "session",
        op,
        "--runtime",
        c.host.runtime,
        "--input",
        "-",
      ],
      input,
      {
        timeoutMs: 60000,
        maxBytes: 1048576,
        env: {
          ...process.env,
          CHELM_SESSION_URL: url,
          CHELM_SESSION_TOKEN: token,
        },
      },
    );
  await rawSession("initialize");
  await rawSession("connect", { session_id: "shem-test" });
  await rawSession("save", {
    submission_id: "before-shem",
    request_ids: [],
    projection: { application: "keep this projection" },
  });
  await coordinator.intake({
    generation: 1,
    request_id: "application-pending",
    payload: { text: "Not implicitly acknowledged by Shem" },
  });
  const env = "SHEM_SAVE_" + randomUUID().replaceAll("-", "").toUpperCase();
  process.env[env] = token;
  t.after(() => delete process.env[env]);
  c.host.checkpoint = { url, token_env: env };
  const host = new HostBinding(c.host, c.limits);
  await host.connect();
  t.after(() => host.close());
  const scope = scopeOf(c),
    store = new StateStore(c.state_dir, scope);
  const inference = new InferenceAdapter(c.inference, c.limits);
  const driver = new Driver({ config: c, host, scope, store, inference });
  let inferenceCalls = 0,
    submits = 0;
  const next = inference.next.bind(inference);
  inference.next = (...args) => {
    inferenceCalls++;
    return next(...args);
  };
  const call = host.call.bind(host);
  host.call = async (...args) => {
    if (args[1] === "submit") submits++;
    const result = await call(...args);
    if (args[1] === "submit") {
      if (faults.loseStatusAfterCommit) faults.loseStatus = true;
      if (faults.statusRuntimeAfterCommit)
        faults.statusRuntime = faults.statusRuntimeAfterCommit;
    }
    return result;
  };
  const counts = () => ({ inferenceCalls, submits });
  return {
    c,
    base,
    host,
    driver,
    store,
    faults,
    coordinator,
    rawSession,
    counts,
    token,
  };
}
function retain(name, f, extra = {}) {
  const dir = process.env.SHEM_CHECKPOINT_EVIDENCE_DIR;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, name + ".json"),
    JSON.stringify(
      {
        synthetic: true,
        no_language_model_used: true,
        state: f.store.read().phase,
        local_receipt: f.store.read().receipt,
        durable_checkpoint: f.store.read().durable_checkpoint ?? null,
        counts: f.counts(),
        ...extra,
      },
      null,
      2,
    ) + "\n",
  );
}

test(
  "published local sessions save observation and cognitive work, preserve projections and leave intake pending",
  { skip: !enabled },
  async (t) => {
    const f = await fixture(t);
    ingest(f.c);
    const memory = await f.driver.once("memory");
    assert.equal(memory.persistence, "durably-saved");
    assert.equal(memory.durable_checkpoint.revision, 2);
    cli(f.c, ["task", "create"], {
      idempotency_key: "synthetic-question",
      text: "What was recorded?",
    });
    const result = await f.driver.once("cognitive");
    assert.equal(result.persistence, "durably-saved");
    assert.equal(result.durable_checkpoint.revision, 3);
    const status = await f.coordinator.status();
    assert.deepEqual(status.head.projection, {
      application: "keep this projection",
    });
    assert.equal(status.pending.length, 1);
    assert.equal(status.pending[0].request_id, "application-pending");
    assert.equal(result.semantic_review, null);
    const stateText = fs.readFileSync(f.store.file, "utf8");
    assert(!stateText.includes(f.token));
    assert(!stateText.includes("Bearer "));
    retain("local-save", f, {
      intake_left_pending: true,
      projection_preserved: true,
    });
  },
);

test(
  "lost checkpoint publication response recovers the original durable receipt without upload, submit or inference replay",
  { skip: !enabled },
  async (t) => {
    const f = await fixture(t);
    ingest(f.c);
    f.faults.losePublish = true;
    await assert.rejects(f.driver.once("memory"));
    assert.equal(f.store.read().phase, "checkpoint_pending");
    assert.equal(f.driver.report().persistence, "checkpoint-pending");
    assert.equal((await f.coordinator.status()).revision, 2);
    const before = f.counts(),
      uploads = f.faults.uploads,
      publications = f.faults.publications;
    const s = f.store.read();
    s.deadline = 0;
    f.store.save(s);
    // A new connection must perform read-only preflight while Chelm's pending
    // checkpoint marker rejects ordinary host mutations.
    const restartedHost = new HostBinding(f.c.host, f.c.limits);
    await restartedHost.connect();
    t.after(() => restartedHost.close());
    f.driver.host = restartedHost;
    const result = await f.driver.resume();
    assert.equal(result.persistence, "durably-saved");
    assert.deepEqual(f.counts(), before);
    assert.equal(f.faults.uploads, uploads);
    assert.equal(f.faults.publications, publications);
    assert.equal((await f.coordinator.status()).revision, 2);
    assert.deepEqual(
      result.durable_checkpoint,
      (await f.coordinator.status()).head,
    );
    retain("lost-save-recovery", f, {
      additional_uploads: 0,
      additional_publications: 0,
      additional_model_calls: 0,
      additional_host_submits: 0,
    });
  },
);

test(
  "unknown checkpoint preflight retains local receipt and resumes without another host commit",
  { skip: !enabled },
  async (t) => {
    const f = await fixture(t);
    ingest(f.c);
    f.faults.loseStatusAfterCommit = true;
    await assert.rejects(f.driver.once("memory"));
    assert.equal(f.store.read().phase, "checkpoint_pending");
    assert.equal(f.store.read().checkpoint, undefined);
    const before = f.counts();
    assert.equal((await f.driver.resume()).persistence, "durably-saved");
    assert.deepEqual(f.counts(), before);
    retain("lost-preflight-recovery", f);
  },
);

test(
  "wrong session runtime refuses before checkpoint upload and retains completed cognition",
  { skip: !enabled },
  async (t) => {
    const f = await fixture(t);
    ingest(f.c);
    f.faults.statusRuntimeAfterCommit = randomUUID();
    const uploads = f.faults.uploads;
    await assert.rejects(
      f.driver.once("memory"),
      /checkpoint_runtime_mismatch/,
    );
    assert.equal(f.store.read().phase, "checkpoint_pending");
    assert.equal(f.faults.uploads, uploads);
    assert.equal(f.store.read().durable_checkpoint, undefined);
    const before = f.counts();
    f.faults.statusRuntime = null;
    assert.equal((await f.driver.resume()).persistence, "durably-saved");
    assert.deepEqual(f.counts(), before);
  },
);

test(
  "reset between local commit and save fences stale checkpoint recovery",
  { skip: !enabled },
  async (t) => {
    const f = await fixture(t);
    ingest(f.c);
    f.faults.losePublish = true;
    await assert.rejects(f.driver.once("memory"));
    await f.coordinator.reset({ generation: 1, reset_id: "synthetic-reset" });
    const before = f.counts(),
      uploads = f.faults.uploads;
    await assert.rejects(f.driver.resume(), /host_generation_changed/);
    assert.deepEqual(f.counts(), before);
    assert.equal(f.faults.uploads, uploads);
    assert.equal(f.store.read().phase, "checkpoint_pending");
    assert.equal(f.store.read().durable_checkpoint, undefined);
    assert.equal((await f.coordinator.status()).head, null);
    retain("reset-fenced", f, { generation: 2, restored_old_head: false });
  },
);

for (const boundary of ["phase:checkpoint_pending", "after:session-save"])
  test(
    `abrupt child termination at ${boundary} resumes save without repeating committed work`,
    { skip: !enabled },
    async (t) => {
      const f = await fixture(t);
      ingest(f.c);
      const configFile = path.join(f.base, "shem.json");
      fs.writeFileSync(configFile, JSON.stringify(f.c));
      const child = spawn(
        process.execPath,
        [
          fileURLToPath(new URL("./driver-kill-fixture.mjs", import.meta.url)),
          configFile,
          boundary,
        ],
        { env: process.env, stdio: ["ignore", "pipe", "pipe"] },
      );
      let stderr = "";
      child.stderr.on("data", (chunk) => (stderr += chunk));
      const [code] = await once(child, "close");
      assert.equal(code, 87, stderr);
      assert.equal(f.store.read().phase, "checkpoint_pending");
      const localReceipt = f.store.read().receipt,
        uploads = f.faults.uploads,
        publications = f.faults.publications;
      // The child has exited; release only its deliberate stale Shem lock.
      fs.rmSync(f.store.lock);
      const host = new HostBinding(f.c.host, f.c.limits);
      await host.connect();
      t.after(() => host.close());
      host.call = () =>
        assert.fail("new claim/stage/submit after committed child");
      f.driver.host = host;
      const result = await f.driver.resume();
      assert.equal(result.persistence, "durably-saved");
      assert.deepEqual(result.receipt, localReceipt);
      assert.deepEqual(f.counts(), { inferenceCalls: 0, submits: 0 });
      if (boundary === "after:session-save") {
        assert.equal(f.faults.uploads, uploads);
        assert.equal(f.faults.publications, publications);
      }
      assert.equal((await f.coordinator.status()).revision, 2);
      retain(
        boundary === "after:session-save"
          ? "restart-after-save"
          : "restart-before-save",
        f,
        {
          child_exit: code,
          repeated_inference: 0,
          repeated_host_submissions: 0,
        },
      );
    },
  );

test(
  "expired local session refuses new cognition before claim or inference",
  { skip: !enabled },
  async (t) => {
    const f = await fixture(t);
    ingest(f.c);
    await f.coordinator.transaction((s) => {
      s.session.expires_at = Date.now() - 1;
      return null;
    });
    await assert.rejects(f.driver.once("memory"), /checkpoint_session_expired/);
    assert.equal(f.store.read(), null);
    assert.deepEqual(f.counts(), { inferenceCalls: 0, submits: 0 });
  },
);

test(
  "near-expiry local session renews through the published binding before cognition",
  { skip: !enabled },
  async (t) => {
    const f = await fixture(t);
    ingest(f.c);
    const before = (await f.coordinator.status()).session;
    await f.coordinator.transaction((s) => {
      s.session.expires_at = Date.now() + f.c.limits.request_ms + 5000;
      return null;
    });
    assert.equal((await f.driver.once("memory")).persistence, "durably-saved");
    const after = (await f.coordinator.status()).session;
    assert.equal(after.fence, before.fence);
    assert.equal(after.session_id, before.session_id);
    assert(after.expires_at > Date.now() + f.c.limits.request_ms + 10000);
  },
);

test(
  "another active publishing session cannot authorize cognition from a stale local binding",
  { skip: !enabled },
  async (t) => {
    const f = await fixture(t);
    ingest(f.c);
    const current = (await f.coordinator.status()).session;
    await f.coordinator.release(current);
    await f.coordinator.acquire({
      generation: current.generation,
      base_revision: current.base_revision,
      session_id: "different-workspace",
    });
    await assert.rejects(f.driver.once("memory"), /host_session_fenced/);
    assert.equal(f.store.read(), null);
    assert.deepEqual(f.counts(), { inferenceCalls: 0, submits: 0 });
  },
);
