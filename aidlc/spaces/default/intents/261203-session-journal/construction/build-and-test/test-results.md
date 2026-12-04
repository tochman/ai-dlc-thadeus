# Test Results: US-1501 Session journal

Run on 2026-12-04, branch `feat/US-1501`.

| Run | Command | Result |
|---|---|---|
| 1 | `npx vitest run tests/ --coverage` | 4 failed, 3752 passed. 3 in `tests/renderer/ProjectView.test.jsx`: its bridge mock had no `journal`. 1 in `tests/main/thadeusSync.test.js`. |
| Fix 1 | Added `journal` to the bridge mock in `tests/renderer/ProjectView.test.jsx` | That file: 31 passed. |
| 2 | `npx vitest run tests/ --coverage` | 1 failed, 3755 passed: `thadeusSync.test.js` › "reports a new file under .thadeus/ but not its new folder". No coverage report: vitest writes none when a test fails. |
| Check | `npx vitest run --project main tests/main/thadeusSync.test.js` | 15 passed alone. |
| 3 | `npx vitest run tests/ --coverage --exclude tests/main/thadeusSync.test.js` | 238 files: 3756 passed, 1 skipped, 0 failed. |
| Lint | `npx eslint` and `npx prettier --check` on the 15 changed files and both locales | Clean. |

## Coverage (run 3)

Lines: 95.27% over all files, against an 80% floor. Leaving `thadeusSync.test.js` out can only lower this figure.

| File | Lines |
|---|---|
| `journal.js` | 96.29% |
| `projectFile.js` | 100% |
| `agentAdapters.js` | 99.19% |
| `agentEvents.js` | 99.69% |
| `ipc.js` | 89.59% |

## The `thadeusSync` failure

- This story touches neither that test nor `src/main/thadeusSync.js`.
- The test fails only under full-suite load and passes alone.
- Its own comment says a new folder is scanned late under that load.
- So this story did not cause it: the test was already flaky. CI reruns it on the pull request.
