# Test Results — Astrometrics ring fix (US-0077)

Branch `fix/US-0077`, 2026-12-04, macOS (load average ~22: the installed THADEUS app and opencode were busy alongside).

## Build

- `npm run build` — success; `dist/THADEUS-0.4.0-universal.dmg` written.
- `npx eslint .` — clean. `npx prettier --check .` — clean.

## Unit and integration tests

- Unit-scoped (Code Generation): `npx vitest run tests/main/watcher.test.js tests/main/pulseObserver.test.js` plus `pulse` and `ipc` test files — 206 passed.
- Full suite, `npx vitest run tests/ --coverage`, three runs:
  1. 3816 passed, 1 failed, 1 skipped (run alongside ESLint and the build).
  2. 3816 passed, 1 failed, 1 skipped.
  3. 3815 passed, 2 failed, 1 skipped; exit 1.
- The failures are both timing limits, in code this story does not touch:
  - `tests/main/freeSessions.test.js` — US-1503 NFR2 "200 sessions … under 500 ms": 528–1113 ms on every retry. Passes on its own (14/14).
  - `tests/main/agentHooksGuard.test.js` (`scripts` project) — RD30 "exit 0 silently within 100 ms": `ETIMEDOUT`. Also fails on its own while the machine is this loaded.
- Every Pulse, watcher and ipc test passed in all three runs.

## Coverage

- Vitest writes no coverage report when a test fails, so the 80% line floor has no local evidence from this machine: **Unverified**.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-SUITE | Testing Contract scope floor | Existing suite green | 2 timing tests fail under load | full runs 1–3 above | build-and-test | Not Met |
| TC-COV | team.md Testing Posture, `vitest.config.mjs` | ≥ 80% lines over `src/**` | not reported | no coverage report on a failing run | build-and-test | Unverified |
| TC-TDD | Testing Contract | Red before Green per behaviour | Red outputs recorded | code-summary.md, developer report | code-generation | Met |
| NFR1 | requirements.md | macOS keeps FSEvents | polling off by default | `pulseObserver.test.js` "no polling by default" | build-and-test | Met |
| NFR2 | requirements.md | 1 s poll interval | `interval: 1000` | `pulseObserver.test.js` polling test | build-and-test | Met |
| NFR3 | requirements.md | no untranslated text | no new user-facing text | diff of `src/` | build-and-test | Met |
| LINT | team.md Code Style | ESLint and Prettier clean | clean | commands above | build-and-test | Met |

## Failure handling

- Rung 1: reran the failing test alone (passes) and the full suite twice more; the failures persist under the machine's load.
- Rung 2: root cause is outside this story's code (timing limits in US-1503 and RD30 tests on a loaded machine); no fix in the generated code would change it.
- Halt-and-ask (no-fix variant): the person chose **Accept failure** (2026-12-04). CI's `verify` job on the pull request runs the full suite with coverage and is the evidence for TC-SUITE and TC-COV.
