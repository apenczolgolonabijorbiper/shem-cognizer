# Config-2 continuation evidence — 2026-11-28

All observations here are synthetic. **No language model was used.** The fixture
uses the real published Chelm 1.4.0 / Harness 0.14.0 packages, authenticated HTTP
MCP and a shell-free scripted process. Owner runtimes are temporary test fixtures.

The complete deterministic suite passed 43/43 checks without skips. After the
final atomic integration-receipt transition and evidence hooks, the focused
config-2/safety run passed 14/14 without skips. Commands:

```sh
SHEM_CHELM_ROOT=<verified-chelm> SHEM_HARNESS_ROOT=<verified-harness> node --test --test-reporter=tap tests/*.test.mjs
SHEM_CHELM_ROOT=<verified-chelm> SHEM_HARNESS_ROOT=<verified-harness> SHEM_LEGACY_EVIDENCE_DIR=<this-directory> node --test --test-reporter=tap tests/legacy*.test.mjs
node tools/parity.mjs --base origin/master
```

`summary.json` retains the observed test names/counts and final source hashes.
The other records retain actual issued work/attempt/submission identities,
validation digests and host receipts. Lost-handoff records show the frozen old
submission and subsequent reviewed attempt. Lost-commit recovery used one submit;
the committed receipt was recovered through status. Refusal records show drafts
without receipts after source/policy changes, without further inference repairs.
The retained-record case verifies an existing claim survives a subsequent cycle;
the long Unicode input spans more than one host text page.

This evidence does not certify real inference, semantic quality, the complete
question/hypothesis/correction/conflict matrix, native local file-worker-v1, actual
consumer deployment or reference promotion. All release gates stay pending. The
latest releases checked are Chelm 1.4.1 and Harness 0.16.0; that host's published
catalog ends at Harness 0.15.0. This continuation retains its original tested pair.
