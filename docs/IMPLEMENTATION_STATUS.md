# Implementation and acceptance status

Recorded 2026-11-28. [Retained deterministic evidence](evidence/2026-11-28/summary.json):
29/29 checks pass on Linux/Node 24; 17 safety/parity checks also pass on Node 22.12.0.
The response-loss record retains the exact synthetic invocation before/after actual
host-commit recovery. These observations do not satisfy the complete release matrix.

 This is a runnable **0.1.0-dev.1 implementation candidate**,
not a qualified release or reference promotion. Tracker #1 remains open.
`compatibility.json` pins the implemented triplet to Shem 0.1.0-dev.1,
Chelm 1.4.0 and Harness 0.14.0. Other pairs fail closed.

The latest releases checked during this continuation are Chelm 1.4.1 and Harness
0.16.0 (published 2026-11-28). Chelm 1.4.1's catalog approves through Harness 0.15.0,
so the latest pair remains blocked. Shem retains its tested 1.4.0 / 0.14.0 pair and
does not claim qualification against the newer host. No approval catalog is bypassed.
The old planning snapshot (Chelm 1.3.0 / Harness 0.13.0) is historical. Published
Chelm 1.4.0 also supplies routing v1 and local sessions; Shem binds routing but
has no local-session checkpoint adapter yet.

| Work package | Implemented here | Remaining acceptance or implementation |
| --- | --- | --- |
| #2 architecture | Replaceable boundaries, config/step schemas, exact package/tool/protocol identities, fail-closed pair | Full cross-version matrix intentionally not advertised |
| #3 host bindings | CLI, stdio MCP, authenticated HTTP MCP; shared provider/cognitive lifecycle | OAuth issuer/client deployment, wider chunk/auth/isolation fault matrix |
| #4 inference | Configurable compatible API, text/native tools, fragmented SSE, bounded errors; requested/observed provenance | Two real endpoints and actual model qualification |
| #5 driver | Delivered Harness procedures, bounded typed reads, shared candidate pipeline, no action/approval tools | Full semantic adversarial/identity/temporal evaluation |
| #6 observations | Semantic changes via config-3 worker v3 on all three transports; isolated config-2 HTTP slots, retained-record processing and bounded integration/lost-response recovery | Native local config-2 file-worker-v1 and full question/hypothesis/correction/conflict acceptance |
| #7 tasks | Independent cognitive queue, bound messages, read-only/propose-learning slot distinction, trusted receipts | Branching/continuation/cancellation and reviewed learning acceptance matrix |
| #8 agents | Shell-free process adapter; explicit MCP start/status/cancel adapter on stdio/HTTP; queue/schema-pinned external read tools with separate credentials and untrusted results | Real agent/server qualification and production service deployment; no generic Work/Cursor launch API |
| #9 recovery | Private durable phases, frozen claim/submission IDs, status-first commit recovery, finite scheduling, renewal/rebase review; config-2 next-attempt reconciliation; durable received decisions/final receipts and MCP status-only recovery | Wider owner-restart/claim-fault matrix and local-session checkpoint adapter; stale local lock requires supervised recovery |
| #10 setup | Validated private config, doctor/status/once/resume/renew/abandon/loop, remote/Windows guidance | Actual consumer Windows/IIS deployment evidence and automated switch qualification |
| #11 provenance | Requested/observed/unknown metadata, token bounds, private retained reports, separate validation/receipt/semantic/checkpoint states | Broader provider cost/cache metrics and budget qualification |
| #12 portability | SudoLang operational spec, portable fault vectors, schemas, traceability, manifest/change parity checks | Alternate-language implementation certification not claimed |
| #13 qualification | Deterministic synthetic host/adapter tests on exact published pair and retained report | Real API + real delegated agent + separate semantic verdicts + predeclared base comparison required |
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
**77/77 deterministic checks pass**, zero skipped, Linux / Node 24.22.3, against
the unchanged verified 1.4.0 / 0.14.0 pair. MCP fixtures are scripted services;
these results do not qualify an actual model, agent or semantic outcome.

The latest releases/catalog were rechecked on 2026-11-30; the 1.4.1 / 0.16.0
mismatch remains. No compatibility pin or release gate is widened. Native local
config-2 file-worker-v1, local-session checkpointing, the remaining task/history
and switch acceptance matrices, actual API/agent deployment, semantic review and
base comparison remain pending. The MCP adapter requires its explicitly
documented Shem-owned server contract; generic MCP tools, Work and Cursor do not
gain an unattended delegation API through discovery.
