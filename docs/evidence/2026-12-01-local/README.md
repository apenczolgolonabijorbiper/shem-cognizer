# Local checkpoint and latest-pair candidate evidence — 2026-12-01

Observed **108/108 deterministic checks passing**, zero skipped, failed or
cancelled, Linux / Node 24.22.3. [Full output](tests.txt) and
[machine-readable summary](summary.json). The tested archives are published
**Chelm 1.5.0 + Harness 0.16.0**; [exact identities and catalog](upstream-check.json).
Both are latest at this check, and that host explicitly approves this Harness.
The earlier catalog mismatch is resolved. Broader release qualification remains open.

Every inference service is a scripted synthetic fixture. **No language model or
actual autonomous agent was used.** Actual model/agent integration, semantic
quality and base comparison remain separate required evidence. Hosted Windows
Server 2022 and macOS results are reported separately on the PR.

The full suite also reruns the previous CLI/stdio/HTTP, provider, config-2 slots,
explicit MCP, external-read, process-termination and parity/tampering checks.
Candidate packaging succeeds; ordinary release packaging remains fail-closed.
No release is published, consumer runtime changed or reference promoted.

Retained local-session records use the real published CLI, authenticated HTTP
transport, DurableSessions coordinator and filesystem store on disposable runtimes:

| Record | Observed boundary |
| --- | --- |
| [local-save.json](local-save.json) | Provider observation and cognitive result have distinct local/durable receipts; application projection retained; application intake still pending |
| [lost-save-recovery.json](lost-save-recovery.json) | Coordinator published, reply lost; original receipt recovered with zero additional inference, local submits, uploads or publications |
| [lost-preflight-recovery.json](lost-preflight-recovery.json) | Local commit retained when session status reply was lost; resumed save did not repeat local work |
| [restart-before-save.json](restart-before-save.json) | Child exits after persisting checkpoint_pending, before save; resumed save retains the local receipt |
| [restart-after-save.json](restart-after-save.json) | Child exits after actual durable save; same save ID recovers without repeating inference or host submit |
| [reset-fenced.json](reset-fenced.json) | Reset advances generation and clears head; stale save stays unresolved and cannot restore the old head |

Additional assertions in `tests/checkpoint.test.mjs` cover wrong runtime, seven
mismatched receipt fields, frozen metadata tampering, credential/endpoint isolation,
expired sessions, renewal and a competing publishing session replacing the saved
local binding. No claim/inference occurs under the expired or replaced session.
New connections can preflight and recover while Chelm holds a pending save marker;
readiness registration is deferred to a new claim.

These are local synthetic fixture observations, not production object-store,
consumer IIS deployment, semantic or actual inference qualification. Application
intake replay/coverage acknowledgements and lifecycle remain application-owned.
Native local file-worker-v1 and the remaining acceptance matrices stay open.
