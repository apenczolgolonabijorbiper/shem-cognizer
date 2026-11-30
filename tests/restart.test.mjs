import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import {
  temporary,
  configAt,
  initialize,
  ingest,
  cli,
  root,
} from "./helpers.mjs";
import { httpFixture } from "./mcp-fixture.mjs";
import { StateStore } from "../src/state.mjs";
import { HostBinding } from "../src/host.mjs";
import { InferenceAdapter } from "../src/inference.mjs";
import { Driver } from "../src/driver.mjs";
import { scopeOf } from "../src/config.mjs";
const enabled =
  !!process.env.SHEM_CHELM_ROOT && !!process.env.SHEM_HARNESS_ROOT;
function child(file, boundary) {
  return new Promise((resolve, reject) => {
    const p = spawn(
      process.execPath,
      [path.join(root, "tests/driver-kill-fixture.mjs"), file, boundary],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let error = "";
    const timer = setTimeout(() => {
      p.kill();
      reject(Error("fault fixture timeout"));
    }, 180000);
    p.stderr.on("data", (data) => (error += data));
    p.once("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    p.once("close", (code) => {
      clearTimeout(timer);
      code === 87
        ? resolve()
        : reject(Error("fault fixture exited " + code + ": " + error));
    });
  });
}
for (const boundary of [
  "phase:inference_pending",
  "phase:inference_received",
  "phase:read_pending",
  "phase:final_pending",
  "after:stage",
  "after:validate",
  "after:submit",
])
  test(
    `actual child termination at ${boundary} preserves identities and avoids duplicate cognition/publication`,
    { skip: !enabled },
    async (t) => {
      const c = configAt(temporary(t));
      initialize(c);
      ingest(c);
      if (boundary === "phase:final_pending")
        cli(c, ["task", "create"], {
          idempotency_key: "restart-final",
          text: "What is the unknown fact?",
        });
      const fixture = await httpFixture(t);
      c.inference = {
        kind: "mcp",
        endpoint: fixture.endpoint,
        principal: "synthetic-worker",
      };
      const file = path.join(c.host.runtime, "test-config.private.json");
      fs.writeFileSync(file, JSON.stringify(c));
      await child(file, boundary);
      const scope = scopeOf(c),
        store = new StateStore(c.state_dir, scope),
        before = store.read();
      // Explicit test-supervisor recovery: the owned child has exited, so clear its stale lock.
      assert(fs.existsSync(store.lock));
      fs.rmSync(store.lock);
      store.acquire();
      t.after(() => store.release());
      const host = new HostBinding(c.host, c.limits),
        inference = new InferenceAdapter(c.inference, c.limits);
      t.after(() => host.close());
      t.after(() => inference.close());
      await host.connect();
      let submits = 0;
      const call = host.call.bind(host);
      host.call = (...args) => {
        if (args[1] === "submit") submits++;
        return call(...args);
      };
      const driver = new Driver({ config: c, scope, store, host, inference });
      if (boundary === "phase:inference_pending") {
        await assert.rejects(driver.resume(), /delegation_not_found/);
        assert.equal(
          fixture.calls.filter((x) => x.name === "shem_agent_start").length,
          0,
        );
        assert.equal(store.read().phase, "inference_pending");
        return;
      }
      const result = await driver.resume();
      assert.equal(result.state, "committed");
      assert.equal(store.read().work.work_id, before.work.work_id);
      const starts = fixture.calls.filter((x) => x.name === "shem_agent_start");
      assert.equal(
        new Set(starts.map((x) => x.input.delegation_id)).size,
        starts.length,
      );
      if (boundary === "phase:inference_received")
        assert.equal(
          starts.filter((x) => x.input.delegation_id === before.inference_id)
            .length,
          1,
        );
      if (boundary === "after:submit") {
        assert.equal(submits, 0);
        assert.equal(result.receipt.status, "committed");
      }
      assert.equal(result.semantic_review, null);
      if (process.env.SHEM_MCP_EVIDENCE_DIR) {
        fs.mkdirSync(process.env.SHEM_MCP_EVIDENCE_DIR, { recursive: true });
        fs.writeFileSync(
          path.join(
            process.env.SHEM_MCP_EVIDENCE_DIR,
            "restart-" + boundary.replaceAll(":", "-") + ".json",
          ),
          JSON.stringify(
            {
              synthetic: true,
              no_language_model_used: true,
              boundary,
              before: {
                phase: before.phase,
                work_id: before.work.work_id,
                inference_id: before.inference_id,
                submission: before.submission ?? null,
              },
              result,
              resumed_submits: submits,
              start_ids: starts.map((x) => x.input.delegation_id),
              duplicate_start_ids: false,
              supervisor_cleared_owned_dead_child_lock: true,
            },
            null,
            2,
          ) + "\n",
        );
      }
    },
  );
