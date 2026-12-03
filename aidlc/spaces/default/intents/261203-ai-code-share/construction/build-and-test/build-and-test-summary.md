# Build and Test Summary: US-1306 The AI share of delivered code

**Result:** green. 229 files, 3,630 tests passed, 1 skipped. Line coverage is 95.13%. ESLint and Prettier are clean. One test failed on the first run and was fixed in this stage (see `test-results.md`).

## Target Verification Matrix

| Target | Source | Verdict | Evidence |
|---|---|---|---|
| TDD for new behaviour | team, NFR6 | Met | Red→Green steps in the code plan; tests for every layer |
| Line coverage ≥ 80% (v8, `src/**`) | team, NFR6 | Met | 95.13% on the full run |
| Existing suite green | scope floor | Met | 229/229 files passed |
| ESLint and Prettier clean | team | Met | both clean on the whole repo |
| 200 PRs worked out under 10 s | NFR3 | Met | test in `tests/main/aiShare.test.js` |
| Nothing written outside `.thadeus/` | FR7, AC1.1.3 | Met | `fileWrite.test.js` allowlist, `aiShare.test.js` |
| Off reads nothing | NFR2, AC1.1.2 | Met | `ipc.test.js` |
| Every text through `t()`, keys in sv and en | NFR4 | Met | `i18nKeys.test.js` |
| Every criterion traced to code | traceability | Met | `sensor-traceability --stage build-and-test` passes |
| Suite green in CI on the pull request | team | N/A | runs on the pull request after Deployment Pipeline |
| Hand check of the `.dmg` | team | N/A | owed before the release tag, not per story |

## Files

`build-instructions.md`, `test-results.md`, `integration-test-instructions.md`, `cross-unit-traceability.md`.
