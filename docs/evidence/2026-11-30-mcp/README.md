# MCP and restart continuation — 2026-11-30

All inputs/services are synthetic. **No language model or actual autonomous agent
was used.** Published Chelm 1.4.0 / Harness 0.14.0 archives, checksums, manifests and
complete inventories were verified by `tools/prepare-upstream.py`. Temporary owner
runtimes use those unchanged packages. No consumer installation was touched.

The full deterministic suite passed **78/78**, with zero failures, cancellations or
skips, on Linux / Node 24.22.3 in 82,293.71 ms. `tests.tap` preserves the exact
output; `summary.json` records every observed case, counts and source/schema/spec
hashes. Cross-platform hosted checks are separate observations.

New coverage includes actual SDK stdio and HTTP agent transport; explicit
capability/schema/principal refusals; malformed/foreign results; unknown ID;
running-delegation timeout and cancellation; lost-response status-only recovery;
plain-text and structured external reads; queue/schema/tool/byte/instance-selector
restrictions; and untrusted external instructions. Independent schema namespaces
cannot collide across services. The agent fixture is a deterministic decision
function, not an LLM integration. These tests do not prove semantic resistance to
hostile instructions; they prove the transport and authority boundaries exercised.

`lost-delegation-response.json` retains a complete synthetic request, its stable
identity, completed fixture output and the exact start/status call sequence. A
restarted client recovers the result without a second start. `published-host-receipts.json`
retains actual observation/cognitive host receipts after the scripted agent and a
separate external read service traverse the normal host validation pipeline.

Seven disposable child processes terminate abruptly without cleanup at persisted
inference-pending, received-decision, read-pending and final-receipt boundaries,
plus immediately after staging, validation and actual host commit. Each child
owns its fixture. The test supervisor observes exit, clears only that dead child's
stale writer lock and resumes the original state. The first case stays unresolved
at `not_found` without starting inference (retained in TAP); the other six records
retain before-state identities and actual recovered host receipts. The post-commit
case performs zero resumed submits. This does not exhaust every possible kill,
owner-service restart, authorization or storage/power-loss interleaving.

`upstream-check.json` records the rechecked published release/catalog status:
Chelm 1.4.1 does not approve latest Harness 0.16.0. The candidate keeps its tested
pair. All release gates remain false, including actual API/model, actual agent,
separate semantic review and base comparison. No release or reference promotion
is claimed. Remaining #1 work is still listed in `docs/IMPLEMENTATION_STATUS.md`.

The 78-case implementation at commit `7455ddf` also passed all hosted jobs on
Linux / Node 22.12 and 24, macOS / Node 24 and Windows / Node 24 in
[run 46335361119](https://github.com/apenczolgolonabijorbiper/shem-cognizer/actions/runs/46335361119).
An earlier Windows run had two intermittent config-2 transport failures. A
same-process warmed HTTP client/server reproduces `ECONNRESET` after a 6.1-second
synchronous gap (`keepalive-reproduction.json` retains source and observed result).
The competing-worker fixture now performs its artifact/stage/validate/submit
operations over authenticated HTTP, avoiding direct synchronous backend work
between the client's requests. Both integration/lost-handoff paths still require
the real host handoff and receipt; no test retry is added. The focused six-case
follow-up passes without skips (`config2-http-followup.tap`). Runtime sources and
production timeouts/recovery behavior are unchanged by this fixture correction.
