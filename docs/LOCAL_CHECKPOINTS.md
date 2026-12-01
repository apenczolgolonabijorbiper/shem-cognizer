# Optional local checkpoint saves

The candidate can save a settled local runtime through **Chelm 1.5.0 + Harness
0.16.0**, using the published `session status|renew|save` CLI. Chelm owns the
checkpoint inventory, exact package checks, immutable uploads, fencing and receipt
recovery. Shem does not implement a coordinator or write its store directly.
This binding is opt-in and CLI-only. Remote observation/cognitive workers remain
independent of local-session deployment.

Prepare and authenticate an application session using the exact published host
[local-session guide](https://github.com/apenczolgolonabijorbiper/chelm-host/blob/v1.5.0/docs/LOCAL_SESSIONS.md).
The operator/application must initialize its store, connect the owned runtime,
retain the session binding and reconcile existing pending work before starting
Shem. The loopback filesystem server is a synthetic fixture; it does not qualify
production storage or deployment.

Add this member to `host` in a private CLI config, or adapt
[local-checkpoint.json](../examples/local-checkpoint.json):

```json
"checkpoint": {
  "url": "https://your-application.example/chelm-session",
  "token_env": "SHEM_SESSION_TOKEN"
}
```

Supply that environment variable privately. Shem maps it to Chelm's expected
`CHELM_SESSION_TOKEN` only for session CLI children and supplies the configured
URL as `CHELM_SESSION_URL`. Session credentials cannot be included in inference
process/MCP environments or external tool endpoints; endpoint roles are separate.
Do not put credentials in configuration, arguments or prompts. Node 24+ and Git
are required locally; no Python runtime is needed by this pair or by preparation.

`doctor` verifies published package identities and session capability versions.
Before a new cycle and bounded inference/upload stages, Shem checks the session's
runtime and remaining lifetime and renews the saved local session binding through
Chelm, verifying its session ID, generation and fence. An active session belonging
to another workspace cannot authorize this one. An expired
or fenced session refuses; Shem never reacquires it implicitly. Request timeouts
must be below 298,000 ms and fit the observed renewal window. A cycle that needs
a longer individual operation requires a different explicitly tested supervisor.

| Observation | Report | Recovery |
| --- | --- | --- |
| Local worker committed, checkpointing disabled | `state=committed`, `persistence=local-committed`, no durable receipt | Existing host receipt is terminal |
| Local worker committed, save pending or unknown | `state=checkpoint_pending`, `persistence=checkpoint-pending` | `resume` recovers the original save; new claims/renew/abandon refuse |
| Authenticated save receipt verified | `state=committed`, `persistence=durably-saved`, `durable_checkpoint` populated | Original checkpoint receipt remains retained separately from the worker receipt |
| Reset, generation mismatch or unavailable storage | Pending state and concise error; no durable success | Reconcile through the application; do not restore an old head or change invocation scope |

Shem freezes a save ID derived from its invocation ID, the authenticated runtime
and generation, the existing authoritative head's application projection and an
**empty acknowledgement list** before calling save. It preserves that exact
publication metadata on every recovery. Chelm's save looks up its authoritative
receipt before upload/publication. A receipt must match runtime, generation, save
ID, metadata digest, projection, acknowledgement inventory and checkpoint hashes.
A lost reply or process exit after save cannot cause new inference or a second
local submit. Recovery can run after the original cognition deadline expires.

Application durable intake remains pending. Shem cannot infer that an intake
request was fully covered merely from a local work receipt. The application must
map inputs to completed work, replay stable request IDs and acknowledge only its
verified coverage through its own save. Preserving an existing projection does
not refresh application UI data; the application owns that update. Do not equate
Shem's runtime checkpoint with acknowledgment of all user requests.

Use the existing commands:

```sh
node bin/shem.mjs status --config /private/shem.json
node bin/shem.mjs resume --config /private/shem.json
```

A restart performs read-only host preflight. Readiness registration is deferred
until the next new claim, allowing connection while Chelm rejects ordinary writes
under a pending checkpoint marker. A stale Shem/host operation/store lock after
abrupt termination still requires supervised inspection; Shem never steals locks.
Other active assignments can prevent checkpoint creation. Coordinate all writers
and stop new claims while reconciling; do not delete protocol state to force a save.

Session initialize/connect/stop/reset, checkpoint restore, intake replay and local
copy cleanup remain application/operator operations. Shem never resets a runtime,
changes the selected durable head to an older checkpoint or grants publishing
session authority. Reset fences a pending old save and leaves its local report
unresolved; an application must retain that evidence and explicitly reconcile the
retired copy. The synthetic tests exercise a real coordinator/file store and
published CLI, including lost responses, separate process exits and reset fencing.
They do not certify a production service or actual model.

Native local config-2 `file-worker-v1` remains unsupported. Its public `worker next`
lacks stable claim request IDs, and it has no assignment-status/receipt lookup for
unknown submissions. Enabling it would require an explicit upstream recovery
contract and acceptance, or a separately specified supervised unknown-outcome
policy. Config-2 local execution can use the existing explicit authenticated HTTP
slot binding on loopback; no fallback is automatic.
