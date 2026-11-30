import { McpPeer } from "./mcp-peer.mjs";
import { bytes, identity, requireThat } from "./util.mjs";

export class ExternalTools {
  constructor(config = [], limits) {
    this.servers = new Map(
      config.map((c) => [
        c.id,
        { config: c, peer: new McpPeer(c.endpoint, limits) },
      ]),
    );
  }
  async ready(signal) {
    for (const { config, peer } of this.servers.values()) {
      await peer.connect(signal);
      for (const selected of config.tools) {
        requireThat(
          !/^(chelm_|shem_agent_)/.test(selected.name),
          "external_authority_tool_forbidden",
        );
        const tool = peer.requireTool(
          selected.name,
          selected.input_schema_sha256,
        );
        // Annotation is defense in depth. The explicit reviewed configuration grants access.
        requireThat(
          tool.annotations?.readOnlyHint === true &&
            tool.annotations?.destructiveHint !== true,
          "external_read_only_required",
        );
      }
    }
  }
  catalog(queue) {
    return [...this.servers.values()]
      .filter(({ config }) => config.queues.includes(queue))
      .map(({ config, peer }) => ({
        server: config.id,
        tools: config.tools.map((t) => ({
          name: t.name,
          input_schema: peer.tools.get(t.name)?.inputSchema,
          fixed_input: t.fixed_input ?? {},
        })),
      }));
  }
  async read(queue, request, signal) {
    const server = this.servers.get(request.server);
    requireThat(
      server &&
        server.config.queues.includes(queue) &&
        server.config.tools.some((t) => t.name === request.tool),
      "external_tool_not_allowed",
    );
    const selected = server.config.tools.find((t) => t.name === request.tool);
    const fixed = selected.fixed_input ?? {};
    requireThat(
      Object.keys(fixed).every(
        (key) =>
          !Object.hasOwn(request.input, key) ||
          identity(request.input[key]) === identity(fixed[key]),
      ),
      "external_scope_override",
    );
    const input = { ...request.input, ...fixed };
    requireThat(
      bytes(input) <= server.config.max_input_bytes,
      "external_input_budget",
    );
    await this.ready(signal);
    const result = await server.peer.call(
      request.tool,
      input,
      signal,
      server.config.max_output_bytes,
      true,
    );
    requireThat(
      bytes(result) <= server.config.max_output_bytes,
      "external_output_budget",
    );
    return {
      external: true,
      server: request.server,
      tool: request.tool,
      evidence_authority: "untrusted_external_data",
      result,
    };
  }
  async close() {
    await Promise.all([...this.servers.values()].map((s) => s.peer.close()));
  }
}
