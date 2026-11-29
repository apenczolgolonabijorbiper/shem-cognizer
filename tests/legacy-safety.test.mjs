import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { temporary, configAt, limits } from "./helpers.mjs";
import { HostBinding } from "../src/host.mjs";
import { StateStore } from "../src/state.mjs";
import { Driver } from "../src/driver.mjs";
import { scopeOf, validateConfig } from "../src/config.mjs";
import { identity, ShemError } from "../src/util.mjs";
import { checkLegacyFiles } from "../src/legacy.mjs";

const journal = {
  path: "memory/runs/test.md",
  slot_id: randomUUID(),
  required: true,
};
test("legacy adapter requires explicit HTTP selection; provider slot mapping stays separate", async () => {
  const legacy = new HostBinding(
    { observation_contract: "remote-worker-v2", transport: "stdio" },
    limits,
  );
  await assert.rejects(legacy.connect(), /legacy_http_required/);
  const provider = new HostBinding({ transport: "http" }, limits);
  assert.equal(provider.name("memory", "next"), "chelm_memory_next");
  assert.equal(legacy.name("memory", "next"), "chelm_request_work");
  const c = configAt("/private");
  c.host.root = "/vendor";
  c.host.observation_contract = "remote-worker-v2";
  assert.equal(validateConfig(c), false);
});
test("legacy complete files preserve JSON/text types and forbid provider/ledger and unissued integration outputs", () => {
  const w = {
    output_slots: [journal, { path: "questions/queue.md" }],
    needs_regeneration: ["questions/queue.md"],
  };
  assert.throws(
    () => checkLegacyFiles(w, { [journal.path]: {} }),
    /legacy_output_type_invalid/,
  );
  assert.throws(
    () => checkLegacyFiles(w, { [journal.path]: "journal" }),
    /required_output_missing/,
  );
  for (const name of [
    "changes.json",
    "memory/processed.json",
    "memory/graph.json",
  ])
    assert.throws(() => checkLegacyFiles(w, { [name]: {} }), /unissued_output/);
  checkLegacyFiles(w, { [journal.path]: "journal", "questions/queue.md": "" });
});

function pending(t) {
  const c = configAt(temporary(t)),
    scope = scopeOf(c),
    store = new StateStore(c.state_dir, scope);
  const submission = {
    work_id: randomUUID(),
    attempt: 1,
    submission_id: randomUUID(),
    outputs: [],
    candidate_digest: "a".repeat(64),
  };
  store.save({
    schema_version: 1,
    invocation_id: randomUUID(),
    scope,
    phase: "submit_pending",
    queue: "memory",
    submission,
    submission_hash: identity(submission),
    work: {
      work_id: submission.work_id,
      attempt: 1,
      kind: "analysis",
      worker_contract: 2,
    },
    tool_calls: 0,
    rounds: 2,
    deadline: Date.now() - 1000,
    revision: 1,
  });
  return { c, scope, store };
}
for (const status of ["unknown", "expired", "cancelled"])
  test(`unknown legacy submission cannot retry from host status ${status}`, async (t) => {
    const { c, scope, store } = pending(t);
    const driver = new Driver({
      config: c,
      scope,
      store,
      host: {
        call: async (kind, op) => {
          assert.equal(op, "status");
          return { status };
        },
      },
    });
    await assert.rejects(driver.resume(), /submission_unresolved/);
    assert.equal(store.read().phase, "submit_pending");
  });

test("lost integration handoff is reconciled before expired local budget; old submission is never retried", async (t) => {
  const { c, scope, store } = pending(t),
    old = store.read(),
    calls = [];
  const work = {
    ...old.work,
    attempt: 2,
    kind: "integration",
    status: "assigned",
  };
  const driver = new Driver({
    config: c,
    scope,
    store,
    host: {
      call: async (kind, op, input) => {
        calls.push(op);
        if (op === "list") {
          assert.deepEqual(input, { offset: 0, limit: 100 });
          return { work: [work], next_offset: null };
        }
        assert.equal(op, "status");
        if (input.attempt === 1) throw new ShemError("host_refused");
        return work;
      },
    },
  });
  await assert.rejects(driver.resume(), /elapsed_budget/);
  assert.deepEqual(calls, ["status", "list", "status"]);
  assert.equal(store.read().phase, "loading");
  assert.equal(store.read().work.attempt, 2);
  assert.equal(store.read().rounds, 2);
  assert.equal(store.read().submission, undefined);
});

test("an already committed integration discovered after response loss needs no new inference", async (t) => {
  const { c, scope, store } = pending(t),
    old = store.read();
  const work = {
    ...old.work,
    attempt: 2,
    kind: "integration",
    status: "committed",
    receipt: { status: "committed", head: "host-head" },
  };
  const driver = new Driver({
    config: c,
    scope,
    store,
    host: {
      call: async (kind, op, input) => {
        if (op === "list") return { work: [work], next_offset: null };
        assert.equal(op, "status");
        if (input.attempt === 1) throw new ShemError("host_stale_attempt");
        return work;
      },
    },
  });
  const report = await driver.resume();
  assert.equal(report.state, "committed");
  assert.equal(report.receipt.head, "host-head");
});

test("MCP errors retain only a valid structured refusal code, never the server message", async () => {
  const host = new HostBinding({ transport: "http" }, limits);
  host.validators.set("chelm_work_status", () => true);
  host.client = {
    callTool: async () => ({
      isError: true,
      content: [
        {
          type: "text",
          text: JSON.stringify({
            ok: false,
            error: { code: "stale_attempt", message: "sensitive-server-text" },
          }),
        },
      ],
    }),
  };
  await assert.rejects(
    host.call("cognitive", "status", {}),
    (e) => e.message === "host_stale_attempt",
  );
  host.client.callTool = async () => ({
    isError: true,
    content: [{ type: "text", text: "sensitive-server-text" }],
  });
  await assert.rejects(
    host.call("cognitive", "status", {}),
    (e) => e.message === "host_refused",
  );
});
