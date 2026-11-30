import fs from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { McpPeer } from "./mcp-peer.mjs";
import { compile } from "./config.mjs";
import { identity, requireThat, ShemError } from "./util.mjs";

export const delegationContract = JSON.parse(
  fs.readFileSync(new URL("../schemas/agent-tools.json", import.meta.url)),
);
const validResponse = compile(
  JSON.parse(
    fs.readFileSync(
      new URL("../schemas/agent-response.schema.json", import.meta.url),
    ),
  ),
);

export class McpDelegation {
  constructor(config, limits) {
    this.config = config;
    this.limits = limits;
    this.peer = new McpPeer(config.endpoint, limits);
  }
  async ready(signal) {
    await this.peer.connect(signal);
    for (const tool of delegationContract)
      this.peer.requireTool(tool.name, identity(tool.inputSchema));
    const info = await this.peer.call("shem_agent_describe", {}, signal);
    requireThat(
      info &&
        typeof info === "object" &&
        info.contract === "shem-agent-v1" &&
        info.principal === this.config.principal &&
        info.idempotent_start === true &&
        info.durable_status === true &&
        info.cancellation === true &&
        info.max_delegation_depth === 0,
      "agent_contract_unavailable",
    );
    this.principal = info.principal;
  }
  binding(messages, id) {
    return {
      schema_version: 1,
      delegation_id: id,
      input_digest: identity(messages),
      principal: this.config.principal,
    };
  }
  result(response, binding) {
    requireThat(validResponse(response), "invalid_delegation_response");
    requireThat(
      ["delegation_id", "input_digest", "principal"].every(
        (k) => response[k] === binding[k],
      ),
      "delegation_binding_mismatch",
    );
    if (response.status === "completed") return response.result;
    requireThat(response.status === "running", "delegation_" + response.status);
    return null;
  }
  async next(messages, id, stepSchema, signal, deadline) {
    const until = Math.min(
      deadline ?? Infinity,
      Date.now() + this.limits.request_ms,
    );
    const timeout = AbortSignal.timeout(Math.max(1, until - Date.now()));
    signal = signal ? AbortSignal.any([signal, timeout]) : timeout;
    await this.ready(signal);
    const binding = this.binding(messages, id);
    try {
      let response = await this.peer.call(
        "shem_agent_start",
        {
          ...binding,
          messages,
          step_schema: stepSchema,
          limits: this.limits,
          deadline: new Date(until).toISOString(),
          max_delegation_depth: 0,
        },
        signal,
      );
      for (;;) {
        const result = this.result(response, binding);
        if (result) return result;
        await delay(100, undefined, { signal });
        response = await this.peer.call("shem_agent_status", binding, signal);
      }
    } catch (error) {
      // A cancellation acknowledgement is not proof that execution never happened.
      if (signal.aborted) await this.cancel(binding).catch(() => {});
      throw error instanceof ShemError
        ? error
        : new ShemError("delegation_outcome_unknown");
    }
  }
  async reconcile(messages, id, signal) {
    await this.ready(signal);
    const binding = this.binding(messages, id);
    const response = await this.peer.call("shem_agent_status", binding, signal);
    const result = this.result(response, binding);
    requireThat(result, "delegation_running");
    return result;
  }
  async cancel(binding) {
    const response = await this.peer.call(
      "shem_agent_cancel",
      binding,
      AbortSignal.timeout(Math.min(1000, this.limits.request_ms)),
    );
    this.result(response, binding);
  }
  async close() {
    await this.peer.close();
  }
}
