# Build and Test Summary: US-1506

## Status

Build-ready and test-ready. The full suite passes: 4,422 tests, 1 skipped, 95.8% line coverage. ESLint and Prettier are clean. It took two loop-backs to Code Generation for NFR2. The person accepted the last gap: the very first load misses 1 s.

## Test types

- Unit and integration tests (vitest, Node): `promoteRequest`, `promotions`, `freeShare`, `freeShareCache`, `freeSessions`, `ipc`, `fileWrite` SD36, `i18nKeys`.
- Renderer tests (jsdom, a DOM emulator): `FreeFlightView.test.jsx`.
- Instructions: `build-instructions.md`, `integration-test-instructions.md`. No performance or security instruction files: the Standard strategy asks for none, and NFR2 was timed with a probe.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| COV-80 | team.md Testing Posture; Testing Contract | ≥ 80% lines, full suite | 95.8% | `coverage/coverage-summary.json`, third run | build-and-test | Met |
| SUITE-GREEN | team.md Testing Posture | full suite passes | 4,422 passed, 0 failed | test-results.md, third run | build-and-test | Met |
| LINT | project.md Mandated | ESLint and Prettier clean | exit 0 | test-results.md, third run | build-and-test | Met |
| NFR2-restart | requirements.md NFR2 | share ≤ 1 s | 0.046 s | probe, test-results.md | build-and-test | Met |
| NFR2-first | requirements.md NFR2 | share ≤ 1 s | 1.72 s (very first load only) | probe, test-results.md | build-and-test | Not Met (accepted by the person) |
| NFR3 | requirements.md NFR3 | TDD, ≥ 80% coverage | Red runs recorded; new files 97–100% | code-summary.md | code-generation | Met |
| CI-before-merge | Testing Contract | tests in CI before merge | N/A | the plan runs no CI Pipeline; the existing `verify` job runs on the pull request | — | N/A |

## Known limitations

- The very first free share load on a machine takes about 1.7 s on a journal this size.
- Spec Kit commands cap their text at 1,000 characters, so a very long list of paths can be cut off.
- The UI was checked in jsdom only, not in the running app. The built-app check by hand is owed.
