# shem-cognizer

Optional cognizer that brings Golem14-harness to life in Chelm-host through local
or remote cognitive processing.

Shem now has a runnable **0.1.0-dev.1 implementation candidate**. It processes
provider observations and memory-backed cognitive tasks through Chelm's public
CLI, stdio MCP or authenticated HTTP MCP contracts, using a configured
OpenAI-compatible API or a bounded noninteractive agent process. Chelm owns
canonical storage, authorization, leases, validation, receipts and publication;
Harness defines cognitive/evidence semantics. Existing agents remain independent.

```sh
npm ci --ignore-scripts
node bin/shem.mjs doctor --config /absolute/private/shem.json
node bin/shem.mjs once --config /absolute/private/shem.json
node bin/shem.mjs status --config /absolute/private/shem.json
node bin/shem.mjs resume --config /absolute/private/shem.json
```

Start from [examples/local.json](examples/local.json) and the
[operator guide](docs/OPERATOR_GUIDE.md). Node >=24.0.0 is required. Remote workers
need no owner filesystem, Git or installed Harness. Local owner operations
use the published Node/Git runtime; Python is no longer required. Keep configuration, credentials and state private.

The candidate is pinned to the latest published supported pair checked on
**2026-12-01: Chelm 1.5.0 + Harness 0.16.0**. Both archives, manifests, complete
file inventories, protocols and tool schemas are verified. Other pairs fail closed.
Remote preflight requires a provisioned Chelm routing identity to inspect the
exact Harness digest. The earlier latest-pair catalog mismatch is resolved.

This is **not a qualified release**. Deterministic tests use synthetic API/process
fixtures and actual published host receipts; they do not qualify a real model or
agent. Real-inference acceptance, separate semantic/base comparison and the remaining
implementation/acceptance matrix still block completion of
[#1](https://github.com/apenczolgolonabijorbiper/shem-cognizer/issues/1). Config-2 observations now have an explicitly selected HTTP output-slot adapter,
including integration review and lost-response recovery. Optional explicit MCP
agent delegation and reviewed external read tools have candidate bindings; see
[their contracts and limits](docs/MCP_ADAPTERS.md). Optional local CLI checkpointing now distinguishes local commits from durable
saves and recovers the original save after response loss. See the
[session setup and recovery guide](docs/LOCAL_CHECKPOINTS.md). Native config-2
file-worker-v1 remains unsupported because its public claim/receipt interface
cannot provide Shem's required stable-ID recovery guarantees. No consumer runtime
is upgraded or reset.

- [Implementation and acceptance status](docs/IMPLEMENTATION_STATUS.md)
- [Architecture and contracts](docs/ARCHITECTURE.md)
- [Base workflow inventory and reuse](docs/BASE_WORKFLOW.md)
- [Selecting, switching and rollback](docs/SWITCHING_TO_SHEM.md)
- [Normative SudoLang specification](spec/COGNIZER.sudo.md)
- [Portable fault vectors](fixtures/operational-cases.json) and [porting guide](docs/PORTING.md)
- [Original programme plan](docs/IMPLEMENTATION_PLAN.md)

The base (Chelm + Harness + a configured agent) remains the initial reference.
Shem's later promotion in #16 and any subsequent base-legacy designation require
separate evidence-backed decisions. Installing this candidate changes neither.

Run `npm test` for unit tests; upstream integration cases are skipped unless both
SHEM_CHELM_ROOT and SHEM_HARNESS_ROOT identify verified published packages. Follow
the operator guide to run the full deterministic matrix. `npm run check` verifies
source/specification/fixture hashes. `node tools/package.mjs --candidate` creates
an explicitly unqualified archive/checksum; regular `npm run package` refuses while
release gates are pending. No publication workflow is enabled.
