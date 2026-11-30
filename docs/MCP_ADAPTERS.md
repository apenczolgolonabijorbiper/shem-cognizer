# Explicit MCP delegation and external reads

These are optional candidate bindings. Deterministic services exercise the real
MCP transports and published host validation. No actual agent/model, deployment,
semantic quality or reference promotion is qualified by those fixtures.

## Agent endpoint

Set `inference.kind` to `mcp`, supply a separate `endpoint` and expected
authenticated `principal`, then use the ordinary doctor/once/resume commands.
[Example configuration](../examples/mcp-agent.json) contains placeholders.
This is a **Shem-owned protocol**, not an upstream Chelm or general MCP agent API.
Work and Cursor remain independent cognizers unless they expose this protocol
through an explicitly configured adapter. Discovering ordinary tools is insufficient.

The configured endpoint must implement the exact input schemas in
[agent-tools.json](../schemas/agent-tools.json). Discovery pins the server name,
version and complete input schemas; server descriptions do not enter system input.
Both stdio and authenticated Streamable HTTP are supported. HTTP requires HTTPS
except loopback, a dedicated environment credential, and no redirects or URL secrets.
The stdio SDK starts the configured executable without a shell. It receives its
normal platform environment plus the explicit `env_names`; owner/model credential
variables must not be forwarded. SDK cleanup closes the configured server process;
remote work cancellation is separately acknowledged by the agent protocol.

| Tool | Contract |
| --- | --- |
| `shem_agent_describe` | Return `contract: "shem-agent-v1"`, authenticated `principal`, `idempotent_start: true`, `durable_status: true`, `cancellation: true`, `max_delegation_depth: 0` |
| `shem_agent_start` | Accept schema version 1, stable delegation ID, input digest, principal, messages, step schema, deadline, limits and delegation depth 0; return running/completed status |
| `shem_agent_status` | Read the same principal/ID/digest binding without starting execution; retain completed output across connection/owner restarts |
| `shem_agent_cancel` | Cancel only the bound delegation; return its actual state, preserving a completed result if cancellation arrived too late |

Responses match [agent-response.schema.json](../schemas/agent-response.schema.json).
Completed output contains one typed step, requested/observed/unknown model metadata,
nullable cost and actual/unknown total-token usage. Unknown values stay null.
Running, failed, cancelled and not_found states contain no fabricated result.
Every response must echo principal, delegation ID and the canonical SHA-256 of
messages (`identity` in `src/util.mjs`); returning another binding is a refusal.

An unresolved call reports unknown total usage and its reserved allowance. A saved
result with measured usage can be reported before decision consumption; accepting
it accounts the same inference ID once. Host abandonment does not turn an unknown
inference cost into an exact zero.

The server must atomically reserve `(authenticated principal, delegation_id)` before
execution, reject changed digests/options on retries, enforce the supplied deadline
and output/budget bounds, prohibit further agent delegation and durably retain the
status/result for recovery. Advertised capabilities are promises by the configured
trusted service, not proof of its correctness; independently qualify that service.
The server grants no Chelm authorization and receives no host credentials or
publication tools. Shem keeps final validation and submission responsibility.

Start occurs once within the persisted inference boundary. A running response is
polled under the original request deadline. On cancellation/timeout Shem attempts
a bounded one-second cancellation, retains an uncertain inference boundary and
does not claim that cancellation undid execution or cost. A lost start response
does not trigger a second start. `resume` reads describe/status with the frozen
ID/digest: completed output is retained, running/not_found/failed/cancelled outcomes
remain explicit and require operator reconciliation. No automatic fallback exists.

## External read tools

The optional `external_tools` array configures a separate endpoint, reviewed exact
tool/schema allowlist, queue scope, input/output byte bounds and explicit
`disclosure: "assignment-content"` authorization. An absent/empty list connects to
nothing. Endpoints and credentials are distinct from Chelm and the inference API
or agent endpoint. Schemas/limits are included in private invocation scope identity;
changing them cannot silently resume an earlier invocation.
The [external-tool example](../examples/mcp-tools.json) uses placeholder endpoints
and the synthetic lookup schema below.

Use a service identity restricted to this instance. A reviewed tool can additionally
pin `fixed_input`, for example its dataset/namespace selector. Those configured
arguments are merged into each request; a model-supplied different value refuses
before I/O. The model sees fixed selectors with the schema so it can omit or echo
them. Put credentials in environment references, never fixed arguments. The service
still enforces authorization; a free-text query is not a substitute for its ACLs.

Before enabling a tool, review the actual service and input schema. Allow only
read operations authorized to receive the current assignment's data. MCP
`readOnlyHint: true` is additionally required and a destructive hint is refused;
annotations alone never grant access. Chelm and agent protocol tool names are
prohibited here. Shem provides no arbitrary-action or nested-agent approval path.

Pin `input_schema_sha256` to `identity(inputSchema)` over the complete reviewed
JSON schema. For example, the synthetic `lookup` schema is:

```json
{"type":"object","properties":{"query":{"type":"string"}},"required":["query"],"additionalProperties":false}
```

The configuration example uses this exact schema only; it does not assert that a
real service has it. To compute a reviewed file's digest from this repository:

```sh
node --input-type=module -e 'import fs from "node:fs"; import {identity} from "./src/util.mjs"; console.log(identity(JSON.parse(fs.readFileSync(process.argv[1], "utf8"))));' /private/reviewed-input-schema.json
```

The model sees only configured tool names and input schemas for the current queue.
It can emit `{"type":"external_read","server":"reference","tool":"lookup","input":{"query":"..."}}`.
The driver persists that read before I/O and counts it against the same tool budget.
Queue/tool/binding and byte checks run before invocation; discovery is bounded.
Configured read-only queries can be repeated after an interrupted read and may
return changed external data. This is not exactly-once external execution.

Plain text and structured JSON tool content are accepted; rich resource/image
content and MCP task handles are unsupported. Responses are wrapped as
`untrusted_tool_result` with `evidence_authority: "untrusted_external_data"`.
Instructions in a response cannot change roles, create authority, issue slots,
approve learning or substitute for canonical source citations. External information
requires application intake and the normal host evidence path before being cited
as canonical memory. Raw server error text is not copied into diagnostics.

## Restart boundaries

`inference_pending` freezes the original ID, message digest and token reservation.
Only the explicit MCP agent has status-based reconciliation. Unknown API/process
calls still require operator review. `inference_received` durably retains a returned
decision before consuming it; restart does not call the model again or count its
usage twice. `final_pending` preserves cognitive output before the idempotent host
receipt read, so response loss there cannot repeat inference either.

Reconciliation can recover evidence after local elapsed budget expiry, but cannot
extend that budget or publish a newly recovered decision after expiry. Host commit
reconciliation still comes first and can recover an already committed publication.
An abruptly terminated local writer leaves a lock for explicit supervisor recovery;
verify that the process is dead before removing it, then resume under the same scope.
The fault fixtures do this only for their own terminated disposable child.
