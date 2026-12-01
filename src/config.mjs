import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import formats from "ajv-formats";
import { requireThat, parse, identity } from "./util.mjs";
function validatorEngine() {
  const engine = new Ajv({ allErrors: true, strict: false });
  formats(engine);
  return engine;
}
const ajv = validatorEngine();
export const schema = JSON.parse(
  fs.readFileSync(new URL("../schemas/config.schema.json", import.meta.url)),
);
export const validateConfig = ajv.compile(schema);
export function loadConfig(file) {
  const config = parse(fs.readFileSync(file, "utf8"));
  requireThat(validateConfig(config), "config_invalid");
  requireThat(
    path.isAbsolute(config.state_dir),
    "state_path_absolute_required",
  );
  if (config.host.transport === "cli")
    requireThat(
      path.isAbsolute(config.host.root) && path.isAbsolute(config.host.runtime),
      "host_paths_absolute_required",
    );
  if (config.host.transport === "http") {
    const u = new URL(config.host.url);
    requireThat(
      u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)),
      "https_required",
    );
    requireThat(
      !u.username && !u.password && !u.search && !u.hash,
      "url_credentials_forbidden",
    );
  }
  const checkpoint = config.host.checkpoint;
  if (checkpoint) {
    requireThat(
      config.limits.request_ms < 298000,
      "checkpoint_request_window_invalid",
    );
    const u = new URL(checkpoint.url);
    requireThat(
      ![config.host.url, config.inference.base_url]
        .filter(Boolean)
        .some((url) => new URL(url).href === u.href),
      "checkpoint_endpoint_roles_conflict",
    );
    requireThat(
      u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)),
      "https_required",
    );
    requireThat(
      !u.username && !u.password && !u.search && !u.hash,
      "url_credentials_forbidden",
    );
    requireThat(
      checkpoint.token_env !== config.inference.key_env &&
        !(config.inference.env_names ?? []).includes(checkpoint.token_env) &&
        checkpoint.token_env !== config.inference.endpoint?.token_env &&
        !(config.inference.endpoint?.env_names ?? []).includes(
          checkpoint.token_env,
        ),
      "checkpoint_credential_disclosure_forbidden",
    );
  }
  if (config.inference.kind === "openai") {
    const u = new URL(config.inference.base_url);
    requireThat(
      u.protocol === "https:" ||
        (u.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)),
      "https_required",
    );
    requireThat(
      !u.username && !u.password && !u.search && !u.hash,
      "url_credentials_forbidden",
    );
  }
  const peers = [
    ...(config.inference.kind === "mcp" ? [config.inference.endpoint] : []),
    ...(config.external_tools ?? []).map((t) => t.endpoint),
  ];
  const reservedEndpoints = new Set(
    [config.host.url, config.inference.base_url, checkpoint?.url]
      .filter(Boolean)
      .map((url) => new URL(url).href),
  );
  const credentials = new Set(
    [
      config.host.token_env,
      config.inference.key_env,
      checkpoint?.token_env,
    ].filter(Boolean),
  );
  const ids = new Set();
  const agentCredential = config.inference.endpoint?.token_env;
  for (const server of config.external_tools ?? []) {
    requireThat(!ids.has(server.id), "duplicate_external_server");
    ids.add(server.id);
    requireThat(
      new Set(server.tools.map((t) => t.name)).size === server.tools.length,
      "duplicate_external_tool",
    );
    requireThat(
      !agentCredential ||
        (server.endpoint.token_env !== agentCredential &&
          !(server.endpoint.env_names ?? []).includes(agentCredential)),
      "mcp_agent_credential_forbidden",
    );
  }
  for (const peer of peers) {
    if (peer.transport === "http") {
      const u = new URL(peer.url);
      requireThat(
        u.protocol === "https:" ||
          (u.protocol === "http:" &&
            ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)),
        "https_required",
      );
      requireThat(
        !u.username && !u.password && !u.search && !u.hash,
        "url_credentials_forbidden",
      );
      requireThat(
        !reservedEndpoints.has(u.href),
        "mcp_endpoint_roles_conflict",
      );
      reservedEndpoints.add(u.href);
    }
    requireThat(
      !credentials.has(peer.token_env) &&
        !(peer.env_names ?? []).some((k) => credentials.has(k)),
      "mcp_owner_credential_forbidden",
    );
  }
  return config;
}
export function scopeOf(config) {
  return identity({
    host: config.host,
    executor: config.executor,
    inference: config.inference,
    limits: config.limits,
    ...(config.external_tools ? { external_tools: config.external_tools } : {}),
  });
}
export function compile(schema, isolated = false) {
  return (isolated ? validatorEngine() : ajv).compile(schema);
}
