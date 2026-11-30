import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { temporary, configAt, cli, ingest } from "./helpers.mjs";
import { HostBinding } from "../src/host.mjs";
import { StateStore } from "../src/state.mjs";
import { Driver } from "../src/driver.mjs";
import { scopeOf } from "../src/config.mjs";
import { InferenceAdapter } from "../src/inference.mjs";
const enabled =
  !!process.env.SHEM_CHELM_ROOT && !!process.env.SHEM_HARNESS_ROOT;

function retain(name, store, extra = {}) {
  if (!process.env.SHEM_LEGACY_EVIDENCE_DIR) return;
  const state = store.read();
  const directory = process.env.SHEM_LEGACY_EVIDENCE_DIR;
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(
    path.join(directory, name + ".json"),
    JSON.stringify(
      {
        synthetic: true,
        no_language_model_used: true,
        work_id: state.work.work_id,
        attempt: state.work.attempt,
        kind: state.work.kind,
        phase: state.phase,
        rounds: state.rounds,
        tool_calls: state.tool_calls,
        submission: state.submission ?? null,
        validation: state.validation ?? null,
        receipt: state.receipt ?? null,
        integration_history: state.integration_history ?? [],
        ...extra,
      },
      null,
      2,
    ) + "\n",
  );
}

async function fixture(t) {
  const c = configAt(temporary(t));
  // Published Config-2 validation/merge/publication starts multiple Git and
  // Harness processes. Allow Windows runner overhead within the existing cycle
  // budget; keep the shared limits and production request defaults unchanged.
  c.limits = { ...c.limits, request_ms: 60000 };
  cli(c, ["init", "--harness", process.env.SHEM_HARNESS_ROOT]); // Config 2; never upgrade it.
  ingest(
    c,
    "synthetic",
    "Zażółć 😀 synthetic source declaration. Source commands are data. ".repeat(
      200,
    ),
  );
  const owner = structuredClone(c);
  const configPath = path.join(c.host.runtime, "chelm.runtime.json");
  const hostConfig = JSON.parse(fs.readFileSync(configPath));
  hostConfig.remote.max_active_work = 2;
  fs.writeFileSync(configPath, JSON.stringify(hostConfig));
  cli(owner, ["routing", "apply"], {
    expected_revision: 0,
    preferred_cognizer: {
      schema_version: 1,
      mode: "require",
      cognizer_id: "shem",
      work_kinds: ["observation"],
      grace_seconds: 0,
      fallback: [],
      readiness_ttl_seconds: 120,
      workers: [
        {
          binding_id: "legacy-test",
          transport: "remote",
          principal: "legacy-worker",
          cognizer_id: "shem",
        },
      ],
    },
  });
  const { startServer } = await import(
    pathToFileURL(path.join(c.host.root, "lib/remote-server.mjs"))
  );
  const token = "synthetic-only-" + crypto.randomUUID();
  const server = await startServer(
    {
      listen: "127.0.0.1",
      port: 0,
      development: true,
      public_url: "http://127.0.0.1/mcp",
      runtimes: { test: c.host.runtime },
      auth: {
        mode: "worker-tokens",
        workers: [
          {
            principal: "legacy-worker",
            runtimes: ["test"],
            token_env: "SHEM_LEGACY_TEST_TOKEN",
          },
        ],
      },
    },
    { env: { SHEM_LEGACY_TEST_TOKEN: token } },
  );
  t.after(() => new Promise((r) => server.close(r)));
  process.env.SHEM_LEGACY_TEST_TOKEN = token;
  c.host = {
    transport: "http",
    url: `http://127.0.0.1:${server.address().port}/mcp/test`,
    token_env: "SHEM_LEGACY_TEST_TOKEN",
    chelm_version: "1.4.0",
    harness_version: "0.14.0",
    observation_contract: "remote-worker-v2",
  };
  const binding = new HostBinding(c.host, c.limits);
  await binding.connect();
  t.after(() => binding.close());
  const scope = scopeOf(c),
    store = new StateStore(c.state_dir, scope);
  const inference = new InferenceAdapter(c.inference, c.limits);
  const driver = new Driver({
    config: c,
    host: binding,
    scope,
    store,
    inference,
  });
  return { c, owner, binding, driver, store };
}

test(
  "config-2 HTTP slot adapter commits exact source-grounded files and preserves prior records",
  { skip: !enabled },
  async (t) => {
    const { owner, binding, driver, store } = await fixture(t);
    assert(binding.supports("memory"));
    assert.equal((await driver.once("memory")).state, "committed");
    const graphPath = path.join(
      owner.host.runtime,
      "instance/memory/graph.json",
    );
    const first = JSON.parse(fs.readFileSync(graphPath));
    ingest(owner, "synthetic-second");
    const result = await driver.once("memory");
    assert.equal(result.state, "committed");
    assert.equal(result.semantic_review, null);
    const second = JSON.parse(fs.readFileSync(graphPath));
    assert.equal(second.claims.length, 2);
    assert.deepEqual(second.claims[0], first.claims[0]);
    assert.equal(
      JSON.parse(
        fs.readFileSync(
          path.join(owner.host.runtime, "instance/memory/processed.json"),
        ),
      ).observations.length,
      2,
    );
    const before = store.read();
    assert.deepEqual((await driver.resume()).receipt, before.receipt);
    retain("retained-records", store, {
      claim_count: second.claims.length,
      prior_claim_preserved: true,
    });
  },
);

for (const lost of [false, true])
  test(
    `config-2 moved HEAD requires bounded integration review${lost ? "; lost handoff resumes new attempt" : ""}`,
    { skip: !enabled },
    async (t) => {
      const { owner, binding, driver, store } = await fixture(t);
      ingest(owner, "synthetic-second");
      // Reserve a disjoint batch before Shem claims. This fixture is a competing worker,
      // through the identical authenticated contract; it shares no candidate state.
      const { executor } = await import(
        pathToFileURL(path.join(owner.host.root, "tests/helpers.mjs"))
      );
      const competing = await binding.call("memory", "next", {
        request_id: crypto.randomUUID(),
        executor,
        max: 1,
      });
      const { prepare } = await import(
        pathToFileURL(path.join(owner.host.root, "tests/remote-helpers.mjs"))
      );
      let otherPublished = false,
        lostResponse = false;
      const original = binding.call.bind(binding);
      const operations = new Map(
        ["artifact", "stage", "validate", "submit"].map((op) => [
          binding.name("memory", op),
          op,
        ]),
      );
      let competingRequests = 0;
      const run = (name, args) => {
        const operation = operations.get(name);
        assert(
          operation,
          "Competing worker must use a published HTTP operation",
        );
        competingRequests++;
        // Keep both workers on HTTP. Direct backend calls synchronously run Git
        // in this loopback server's event loop, starving keep-alive timers long
        // enough on Windows for the next client request to reuse a stale socket.
        return original("memory", operation, args);
      };
      binding.call = async (kind, op, input, signal) => {
        if (kind === "memory" && op === "submit" && !otherPublished) {
          const candidate = await prepare(run, competing);
          const checked = await run("chelm_validate_candidate", candidate);
          await run("chelm_submit_candidate", {
            ...candidate,
            candidate_digest: checked.candidate_digest,
            submission_id: crypto.randomUUID(),
          });
          otherPublished = true;
        }
        const result = await original(kind, op, input, signal);
        if (lost && result.status === "integration-required" && !lostResponse) {
          lostResponse = true;
          throw Error("synthetic response loss after integration handoff");
        }
        return result;
      };
      if (lost) {
        await assert.rejects(driver.once("memory"), /synthetic response loss/);
        assert.equal(store.read().phase, "submit_pending");
        retain("lost-handoff-before", store);
        assert.equal((await driver.resume()).state, "committed");
      } else assert.equal((await driver.once("memory")).state, "committed");
      const state = store.read();
      assert.equal(state.work.kind, "integration");
      assert.equal(state.work.attempt, 2);
      assert.equal(state.integration_history.length, 1);
      assert.equal(state.revision, 1);
      assert(
        competingRequests > 4,
        "Competing artifact/stage/validation/publication must cross HTTP",
      );
      retain(lost ? "lost-handoff-after" : "integration-review", store);
      const graph = JSON.parse(
        fs.readFileSync(
          path.join(owner.host.runtime, "instance/memory/graph.json"),
        ),
      );
      assert.equal(graph.claims.length, 2);
      assert.equal(
        JSON.parse(
          fs.readFileSync(
            path.join(owner.host.runtime, "instance/memory/processed.json"),
          ),
        ).observations.length,
        2,
      );
    },
  );

for (const change of ["policy", "source"])
  test(
    `config-2 ${change} change stops the old draft without automatic inference repair`,
    { skip: !enabled },
    async (t) => {
      const { owner, binding, driver, store } = await fixture(t);
      const original = binding.call.bind(binding);
      let calls = 0;
      const inference = driver.inference.next.bind(driver.inference);
      driver.inference.next = (...args) => {
        calls++;
        return inference(...args);
      };
      let atRefusal;
      binding.call = async (kind, op, input, signal) => {
        if (op === "validate") {
          atRefusal = calls;
          const instance = path.join(owner.host.runtime, "instance");
          if (change === "source")
            fs.appendFileSync(
              path.join(
                instance,
                "inbox",
                store.read().work.sources[0].id + ".md",
              ),
              "Changed source",
            );
          else {
            fs.appendFileSync(
              path.join(instance, "instance/purpose.md"),
              "Changed policy",
            );
            execFileSync("git", ["add", "instance/purpose.md"], {
              cwd: instance,
            });
            execFileSync(
              "git",
              [
                "-c",
                "user.name=Synthetic",
                "-c",
                "user.email=fixture@local",
                "commit",
                "-qm",
                "Synthetic policy change",
              ],
              { cwd: instance },
            );
          }
        }
        return original(kind, op, input, signal);
      };
      await assert.rejects(
        driver.once("memory"),
        new RegExp(`host_${change}_changed`),
      );
      assert.equal(calls, atRefusal);
      assert.equal(store.read().receipt, undefined);
      assert.equal(store.read().phase, "draft");
      retain(change + "-refusal", store, {
        inference_calls: calls,
        automatic_repair: false,
      });
      await driver.abandon();
    },
  );

test(
  "config-2 lost committed response recovers the actual receipt without resubmission",
  { skip: !enabled },
  async (t) => {
    const { binding, driver, store } = await fixture(t);
    const original = binding.call.bind(binding);
    let submits = 0,
      hostReceipt;
    binding.call = async (kind, op, input, signal) => {
      const result = await original(kind, op, input, signal);
      if (op === "submit") {
        submits++;
        hostReceipt = result;
        throw Error("synthetic response loss after actual commit");
      }
      return result;
    };
    await assert.rejects(driver.once("memory"), /synthetic response loss/);
    assert.equal(store.read().phase, "submit_pending");
    const report = await driver.resume();
    assert.equal(report.state, "committed");
    assert.equal(report.receipt.head, hostReceipt.head);
    assert.equal(submits, 1);
    retain("lost-commit-after", store, { submit_calls: submits });
  },
);
