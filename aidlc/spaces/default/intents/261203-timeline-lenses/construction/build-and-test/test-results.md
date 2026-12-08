# Test Results: Timeline lenses (US-0307)

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 0 | all green; lines 95.07%, statements 93.24%, branches 86.47%, functions 91.25% |
| `npx vitest run tests/` (twice) | 1 | 3,583 passed, 1 skipped, 1 failed (227 files) |
| `npx vitest run --project main tests/main/thadeusSync.test.js` | 0 | 15 passed |
| `npx eslint .` | 0 | clean |
| `npx prettier --check .` | 0 | clean after formatting `tests/main/eventGroups.test.js` |
| `npx electron-vite build` | 0 | built |

Per file: `src/shared/eventGroups.js` lines 100%; `src/renderer/Timeline.jsx` lines 84.61%.

## The one failure

`tests/main/thadeusSync.test.js` › "reports a new file under .thadeus/ but not its new folder (US-0070 AC2)" timed out waiting for a file-watcher event (`expected [] to include '.thadeus/fresh/a.json'`). It is outside this change (no file it touches was changed), it passed in the coverage run, and the file passes 15/15 when run alone. It is a timing flake under the full suite's load, not caused by US-0307.
