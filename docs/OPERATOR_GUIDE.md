# Operate the implementation candidate

Use Node >=24.0.0 and `npm ci --ignore-scripts`. A native HTTP worker needs Node
and the locked dependencies only. The owner host separately needs its published
Harness and Git; Python is not a runtime dependency. Keep vendor packages read-only and put Shem configuration
and operational state outside vendor directories and IIS public roots.

Copy examples/local.json to a private operator path and replace every placeholder.
Select exactly the verified Chelm 1.5.0 / Harness 0.16.0 pair; use Chelm's documented
package preparation and runtime upgrade procedures separately. Shem neither
initializes/upgrades a runtime nor selects a provider. Drain prior candidate invocations
using their original binaries/configuration before changing the pinned pair. An
unresolved invocation cannot be resumed under a different scope or package pair. Default observation processing requires an already selected config-3 provider.
For config-2, use the explicit HTTP recipe below; no automatic fallback occurs.

Configure your actual gateway's compatible chat-completions base URL and model.
For example a corporate `/api/mli/v1` prefix is retained; Shem appends only
`/chat/completions`. `structured_text` explicitly requests the typed JSON protocol
without native functions; `native_tools` requires compatible function-call support.
Neither mode implies that an arbitrary gateway/model implements the needed API.
Set only the referenced environment variable for authentication. Optional key_env
may be omitted for an explicitly anonymous endpoint.

```sh
node bin/shem.mjs doctor --config /private/shem.json
node bin/shem.mjs once --config /private/shem.json
node bin/shem.mjs status --config /private/shem.json
node bin/shem.mjs resume --config /private/shem.json
node bin/shem.mjs renew --config /private/shem.json
node bin/shem.mjs abandon --config /private/shem.json
node bin/shem.mjs loop --config /private/shem.json
```

`doctor` checks the host pair/capabilities and referenced model credential, without
claiming work or invoking inference. Routing identity inspection is read-only. Registration/heartbeat is deferred
until a new claim and uses an already administrator-provisioned identity. It cannot
create that identity, change policy or prove semantic quality. `once` starts with
the first configured queue. `loop` alternates queues for at most limits.cycles and
honors no-work delays. Scheduling belongs in your service supervisor; stopping a
process does not imply an owned host assignment has been abandoned.

Use `status` after interruption. `resume` reconciles a frozen submission before
any further inference; a recovered committed receipt is terminal even after the
local deadline. Do not change config/model/endpoint/scope to recover old work.
Unknown API/process inference stays blocked: inspect provider/agent state and costs,
then abandon the host assignment if safe. This candidate has no automatic inference
replay override. A stopped invocation retains its lease until explicitly abandoned. Nonempty host
validation warnings stop publication for operator review; there is no automatic
warning-approval override in this candidate.

An explicitly configured MCP agent can reconcile a completed delegation through
its original ID/digest/status without starting another inference. See
[MCP bindings, read-tool policy and restart states](MCP_ADAPTERS.md). Received
decisions are saved before use, so restart consumes them once. Unknown outcomes
never authorize a changed invocation, larger budget or automatic fallback.

Each state directory allows one writer. After a crash, writer.lock may remain.
Verify the original process and its children have exited before removing that
single stale lock file and running resume. Do not remove it while another process
is active. State requires a supported local filesystem, not a network share.
Windows ACLs, filesystem crash guarantees and backups are operator responsibilities.
Snapshots/reports are private and may contain source data; logs contain concise
reports only. At 100 retained invocation archives, new claims stop until the
operator securely archives completed evidence. Never discard unresolved state.

For stdio, replace only host with this shape (absolute paths are operator values):

```json
{
  "transport":"stdio",
  "command":"/absolute/path/to/node",
  "args":["/vendor/chelm-host/bin/chelm-mcp.mjs","--runtime","/private/runtime"],
  "root":"/vendor/chelm-host",
  "runtime":"/private/runtime",
  "chelm_version":"1.5.0",
  "harness_version":"0.16.0",
  "env_names":["PATH","HOME","SystemRoot","USERPROFILE","TEMP","TMP"]
}
```

For native remote HTTP, configure the host's existing worker token or existing
OAuth bearer token in a referenced environment variable. No owner paths are used:

```json
{
  "transport":"http",
  "url":"https://your-host.example/mcp/your-runtime",
  "token_env":"SHEM_HOST_TOKEN",
  "chelm_version":"1.5.0",
  "harness_version":"0.16.0"
}
```

Remote preflight requires the operator's provisioned routing-worker binding in
Chelm routing v1. Its status exposes the selected Harness manifest before any
claim; Shem verifies it and registers declared memory/cognitive contracts. A remote
connection without that binding fails before claims. This is an explicit candidate
restriction: plain routing-disabled remote operation lacks the required manifest
preflight. Local CLI or stdio with root/runtime verifies packages locally. Shem
cannot claim latest-pair readiness merely from an HTTP version label.

For a configured noninteractive agent, replace only inference:

```json
{
  "kind":"process",
  "command":"/absolute/path/to/your-agent-adapter",
  "args":["--your-documented-noninteractive-mode"],
  "env_names":["YOUR_AGENT_KEY"]
}
```

That executable must implement the request/result protocol in spec/COGNIZER.sudo.md;
it is not a claim that a particular commercial CLI accepts these flags or payloads.
The result echoes delegation_id/input_digest and returns a typed step. No generic
Work/Cursor launch API or subscription reuse is provided. Independent agents may
instead use the base workflow and connect to Chelm directly.

The optional MCP adapter requires the exact Shem-owned delegation contract;
[MCP_ADAPTERS.md](MCP_ADAPTERS.md) describes the server obligations and examples.
Generic tool servers cannot be used as agents. Reviewed external read tools have
their own explicit queue/schema/disclosure policy and separate credentials.

On Windows use actual absolute Windows paths with JSON-escaped backslashes and
`node.exe` as the explicit executable. Run the colocated CLI outside IIS requests,
under a dedicated service identity with read access to packages and restricted
write access to its private state/runtime. Develop with IIS Express under the
interactive identity; full IIS on Windows Server 2022 requires appropriate app
pool/service ACLs and host verification. Shem need not run inside the app pool.
This guide is not an observed deployment on your machines. Use normal trusted
certificate configuration such as NODE_EXTRA_CA_CERTS and environment proxy support
provided by the selected Node runtime; never disable TLS verification. Env names
needed by child processes must be explicitly allowed. Do not put credentials in args.

For deterministic acceptance on disposable runtimes:

```sh
node tools/prepare-upstream.mjs --destination /tmp/shem-upstreams
cd /tmp/shem-upstreams/chelm-host
npm ci --ignore-scripts
cd /path/to/shem-cognizer
SHEM_CHELM_ROOT=/tmp/shem-upstreams/chelm-host SHEM_HARNESS_ROOT=/tmp/shem-upstreams/golem-harness npm test
npm run check
node tools/package.mjs --candidate
```

The scripted agent and fake model endpoints used by tests are test-only. Keep real
API, agent and semantic acceptance separate, retain exact synthetic inputs/outputs,
and do not introduce synthetic facts into an existing consumer runtime.

## Config-2 observation slots

For an existing config-2 runtime, start the published Chelm HTTP MCP service using
its operator instructions, provision the authenticated routing worker, and copy the
[examples/remote-legacy.json](../examples/remote-legacy.json). Its explicit selector is:

```json
"observation_contract": "remote-worker-v2"
```

Keep `queues: ["memory"]` for observation-only processing. Run the same
`doctor`, `once`, `status` and `resume` commands. This option requires HTTP;
a local loopback HTTP service uses the identical contract. CLI/stdio config-2
file-worker-v1 bindings are not implemented. Omitting the field or selecting
`memory-worker-v3` keeps the config-3 provider path; mismatched runtimes fail closed.
This option does not upgrade or change the owner's storage configuration.

The adapter reads and verifies the issued protocol/source/file artifacts, stages
complete changed files into issued slots, and requires host validation plus an actual
committed receipt. JSON outputs are objects; Markdown outputs are strings. Retain
unrelated claims, hypotheses, questions and corrections. Never submit a processed
ledger, lock, provider changes.json or any unissued file.

If a concurrent publication needs integration review, Shem retains the original
submission record, loads the host's new attempt, and regenerates only issued
summaries and its journal within the original inference/tool/time budgets. A lost
handoff response is recovered with authenticated assignment list/status reads.
The old attempt is never resubmitted after discovering a new one. Source/policy
changes and opaque failures stop processing; inspect the saved diagnostic and
abandon/reclaim explicitly. Unknown host status cannot trigger a submission retry.
These deterministic paths have synthetic qualification only, without a model-quality
verdict or an operational deployment certification.


## Optional durable local saves

See [LOCAL_CHECKPOINTS.md](LOCAL_CHECKPOINTS.md) and
[examples/local-checkpoint.json](../examples/local-checkpoint.json). This requires
a separately provisioned authenticated local session and explicit `host.checkpoint`
configuration on the CLI transport. Shem does not initialize, acquire, reset or
switch sessions automatically. A pending save must be recovered before a new claim,
selection change or rollback. The model never receives session credentials.
