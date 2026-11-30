// Separate from Chelm: configured MCP peers never inherit owner credentials.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { compile } from "./config.mjs";
import {
  boundedFetch,
  bytes,
  identity,
  parse,
  requireThat,
  ShemError,
} from "./util.mjs";

export class McpPeer {
  constructor(config, limits) {
    this.config = config;
    this.limits = limits;
    this.tools = new Map();
  }
  async connect(signal) {
    if (this.connected) return;
    const c = this.config;
    this.client = new Client({ name: "shem-cognizer", version: "0.1.0-dev.1" });
    if (c.transport === "stdio")
      this.transport = new StdioClientTransport({
        command: c.command,
        args: c.args,
        stderr: "ignore",
        env: Object.fromEntries(
          (c.env_names ?? [])
            .filter((k) => process.env[k] !== undefined)
            .map((k) => [k, process.env[k]]),
        ),
      });
    else {
      const token = process.env[c.token_env];
      requireThat(token, "mcp_credential_missing");
      this.transport = new StreamableHTTPClientTransport(new URL(c.url), {
        fetch: (url, init) =>
          boundedFetch(
            url,
            init,
            this.limits.context_bytes,
            this.limits.request_ms,
          ),
        requestInit: {
          headers: { Authorization: "Bearer " + token },
          redirect: "error",
        },
      });
    }
    try {
      const timeout = AbortSignal.timeout(this.limits.request_ms);
      signal = signal ? AbortSignal.any([signal, timeout]) : timeout;
      const options = { signal, timeout: this.limits.request_ms };
      await this.client.connect(this.transport, options);
      const version = this.client.getServerVersion();
      requireThat(
        version?.name === c.server_name &&
          version?.version === c.server_version,
        "mcp_server_identity_changed",
      );
      let cursor;
      const seen = new Set();
      do {
        const page = await this.client.listTools(
          cursor ? { cursor } : {},
          options,
        );
        requireThat(
          bytes(page) <= this.limits.context_bytes,
          "mcp_discovery_budget",
        );
        for (const tool of page.tools) {
          requireThat(!this.tools.has(tool.name), "mcp_duplicate_tool");
          this.tools.set(tool.name, {
            ...tool,
          });
        }
        requireThat(this.tools.size <= 200, "mcp_discovery_budget");
        cursor = page.nextCursor;
        if (cursor) {
          requireThat(!seen.has(cursor), "pagination_stalled");
          seen.add(cursor);
        }
      } while (cursor);
      this.connected = true;
    } catch (error) {
      await this.close().catch(() => {});
      throw error instanceof ShemError
        ? error
        : new ShemError("mcp_preflight_failed");
    }
  }
  requireTool(name, schemaHash) {
    const tool = this.tools.get(name);
    requireThat(tool, "mcp_capability_missing");
    requireThat(
      identity(tool.inputSchema) === schemaHash,
      "mcp_tool_contract_changed",
    );
    // Only reviewed schemas are compiled, each with its own $id namespace.
    tool.validate ??= compile(tool.inputSchema, true);
    return tool;
  }
  async call(
    name,
    input,
    signal,
    maxBytes = this.limits.output_bytes,
    textContent = false,
  ) {
    const tool = this.tools.get(name);
    requireThat(tool?.validate(input), "mcp_input_invalid");
    requireThat(bytes(input) <= this.limits.context_bytes, "mcp_input_budget");
    let response;
    try {
      response = await this.client.callTool(
        { name, arguments: input },
        undefined,
        {
          signal,
          timeout: this.limits.request_ms,
        },
      );
    } catch {
      throw new ShemError("mcp_outcome_unknown");
    }
    requireThat(bytes(response) <= maxBytes, "mcp_output_budget");
    requireThat(!response.isError, "mcp_tool_refused");
    requireThat(!response._meta?.relatedTask, "mcp_task_protocol_unsupported");
    if (textContent) {
      requireThat(
        (response.content ?? []).every((item) => item.type === "text"),
        "mcp_content_unsupported",
      );
      return {
        content: response.content ?? [],
        ...(response.structuredContent
          ? { structuredContent: response.structuredContent }
          : {}),
      };
    }
    return (
      response.structuredContent ??
      parse(
        (response.content ?? [])
          .filter((x) => x.type === "text")
          .map((x) => x.text)
          .join(""),
      )
    );
  }
  async close() {
    await this.client?.close();
    this.connected = false;
    this.tools.clear();
  }
}
