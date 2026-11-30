# Implementation and acceptance status

Current continuation: **2026-12-01**. This is a runnable
**0.1.0-dev.1 implementation candidate**, not a qualified release or reference
promotion. Tracker #1 and first-release acceptance remain open.

`compatibility.json` now pins the exact published **Chelm 1.5.0 + Harness 0.16.0**
pair, both latest at this check. Chelm's published catalog explicitly approves
that Harness for file workers, cognition and providers. The previous mismatch
is resolved. Complete archives/manifests/files, consumed protocols, CLI schemas
and stdio/HTTP shapes are verified; no catalog or version check is bypassed.
Node 24+ is now the sole candidate runtime/CI target. Package preparation is Node,
with bounded ZIP/inventory verification; no Python setup step remains.

Optional `host.checkpoint` binds CLI to published durable-session-v1 and
runtime-checkpoint-v1. Local receipts and durable receipts are separate.
Lost saves and abrupt process exits recover a frozen save ID before any new
cognition or host publication. Application projections are preserved and frozen;
Shem never implicitly acknowledges application intake. Session fencing/reset,
credential isolation and finite request windows are enforced. The consuming app
still owns intake replay, coverage mapping, session acquisition and full reset.
**108/108 checks pass locally**, zero failures/skips/cancellations, Linux / Node
24.22.3. All inference services are scripted fixtures; no model was used. Hosted
platform results are reported separately on the PR.
See [setup and limits](LOCAL_CHECKPOINTS.md) and the
[retained synthetic evidence](evidence/2026-12-01-local/README.md).

Historical evidence: the initial continuation passed 29 checks, and #24 passed
78 checks against Chelm 1.4.0 / Harness 0.14.0. Those original records are preserved
unchanged. They do not qualify the new pair; its observations are retained separately.

| Work package | Implemented here | Remaining acceptance or implementation |
| --- | --- | --- |
| #2 architecture | Replaceable boundaries, config/step schemas, exact package/tool/protocol identities, fail-closed pair | Full cross-version matrix intentionally not advertised |
| #3 host bindings | CLI, stdio MCP, authenticated HTTP MCP; shared provider/cognitive lifecycle | OAuth issuer/client deployment, wider chunk/auth/isolation fault matrix |
| #4 inference | Configurable compatible API, text/native tools, fragmented SSE, bounded errors; requested/observed provenance | Two real endpoints and actual model qualification |
| #5 driver | Delivered Harness procedures, bounded typed reads, shared candidate pipeline, no action/approval tools | Full semantic adversarial/identity/temporal evaluation |
| #6 observations | Semantic changes via config-3 worker v3 on all three transports; isolated config-2 HTTP slots, retained-record processing and bounded integration/lost-response recovery | Native local config-2 file-worker-v1 and full question/hypothesis/correction/conflict acceptance |
| #7 tasks | Independent cognitive queue, bound messages, read-only/propose-learning slot distinction, trusted receipts | Branching/continuation/cancellation and reviewed learning acceptance matrix |
| #8 agents | Shell-free process adapter; explicit MCP start/status/cancel adapter on stdio/HTTP; queue/schema-pinned external read tools with separate credentials and untrusted results | Real agent/server qualification and production service deployment; no generic Work/Cursor launch API |
| #9 recovery | Private durable phases, frozen claim/submission IDs, status-first commit recovery, finite scheduling, renewal/rebase review; config-2 next-attempt reconciliation; durable received decisions/final receipts, MCP status-only recovery and optional local-session checkpoint saves | Wider owner-restart/claim-fault matrix; stale local lock requires supervised recovery |
| #10 setup | Validated private config, doctor/status/once/resume/renew/abandon/loop, remote/Windows guidance | Actual consumer Windows/IIS deployment evidence and automated switch qualification |
| #11 provenance | Requested/observed/unknown metadata, token bounds, private retained reports, separate validation/receipt/semantic/checkpoint states | Broader provider cost/cache metrics and budget qualification |
| #12 portability | SudoLang operational spec, portable fault vectors, schemas, traceability, manifest/change parity checks | Alternate-language implementation certification not claimed |
| #13 qualification | Deterministic synthetic host/adapter tests on exact published pair and retained report | Full deterministic/adversarial matrix, real API + real delegated agent + separate semantic verdicts + predeclared base comparison required |
| #14 release | Reproducible candidate archive/checksum; regular package fails closed on pending gates | No release published; first-release gates remain blocking |
| #15 base inventory | Exact upstream identities, procedure/API/test/evidence reuse map | Retained comparative observations still pending |
| #16 succession | Base remains initial reference; no automatic selection change | Later explicit evidence-backed promotion; subsequent legacy policy is separate |
| #17 switching | Actual CLI commands, transport config, published routing capability and drain/recovery procedure | Complete competing-worker/fallback/rollback acceptance; not certified operational switching |

This implementation does not revise away the tracker's first-release requirements.
The pending items above remain required before claiming full tracker completion.
No child issue is closed merely because part of its implementation exists.

Tests use scripted extraction and local HTTP fixtures, clearly marked **No
language model used**. They demonstrate actual package verification, protocol
reads, source hashes, staging/validation and host receipts. They do not demonstrate
semantic quality, real provider availability or a real autonomous-agent integration.
No configured provider credential or real noninteractive agent was available in
this implementation environment. No private consumer runtime was upgraded.

Release blockers are machine-readable. Initial qualified release and promotion
are different gates; reference promotion is not required to package an initial
qualified candidate once its actual release requirements pass.

Continuation evidence is recorded separately under `evidence/2026-11-28-config2/`.
The config-2 checks exercise an actual published HTTP service and real host commits
using a shell-free scripted process adapter. They cover long Unicode source pages,
retained claims, concurrent HEAD movement/integration, lost handoff/commit responses,
source/policy refusals, output-slot separation and status-first recovery. They do
not close all #6 criteria: answered-question events, all retained correction shapes,
structured-record conflicts and native local file-worker-v1 still need qualification.

Latest release/catalog source checks:
- https://github.com/apenczolgolonabijorbiper/chelm-host/releases/tag/v1.4.1
- https://github.com/apenczolgolonabijorbiper/golem14-harness/releases/tag/v0.16.0
- https://github.com/apenczolgolonabijorbiper/chelm-host/blob/v1.4.1/harness-compatibility.json

Continuation on **2026-11-30** adds explicit MCP delegation and external read
bindings, durable received-decision/final-receipt recovery and seven actual child
termination boundaries. [Retained evidence](evidence/2026-11-30-mcp/README.md):
**78/78 deterministic checks pass**, zero skipped, Linux / Node 24.22.3, against
the unchanged verified 1.4.0 / 0.14.0 pair. MCP fixtures are scripted services;
these results do not qualify an actual model, agent or semantic outcome.

Historical #24 continuation (superseded by the current pair above):
the releases/catalog check then reported a 1.4.1 / 0.16.0
mismatch remains. No compatibility pin or release gate is widened. At that point native local
config-2 file-worker-v1, local-session checkpointing, the remaining task/history
and switch acceptance matrices, actual API/agent deployment, semantic review and
base comparison remain pending. The MCP adapter requires its explicitly
documented Shem-owned server contract; generic MCP tools, Work and Cursor do not
gain an unattended delegation API through discovery.
