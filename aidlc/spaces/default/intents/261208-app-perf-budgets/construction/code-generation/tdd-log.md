# TDD log: US-0429

Each Red was run before its Green, with only the test being worked on.

| Step | Red command | Failing output (before Green) | Green |
|---|---|---|---|
| 1 | `npx vitest run tests/main/perfLib.test.js` | runner check: 33 passed | - |
| 2 | `npx vitest run tests/main/perfLib.test.js` | 9 failed: `TypeError: summariseCpuProfile is not a function` (also `summariseHeap`, `viewSwitchStats`) | 42 passed |
| 2 (after the first real profile) | `npx vitest run tests/main/perfLib.test.js -t "groups strings"` | 1 failed: heap rows named by string text (`{"tokens":1}`, `# a long audit log`) instead of `(string)` | 56 passed |
| 5 | `npx vitest run tests/main/perfLib.test.js` | 13 failed: `TypeError: checkBudgets is not a function`; `expected undefined to be 1` (compare had no exit code) | 55 passed |
| 7 | `npx vitest run tests/main/pulseObserver.test.js -t "watchProjectFiles"` | 3 failed: `expected "watch" to be called 1 times, but got 0 times`; `Cannot read properties of undefined (reading 'emit')`; `expected [] to have a length of 1 but got +0` | 39 passed (with `watcher.test.js`) |
| 9 | `npx vitest run tests/renderer/pulseScene.test.jsx -t "cached bolt layers"` | 6 failed: `expected [] to have a length of 1`; `boltLayerCount is not a function`; body + live calls `[…(1128)]` vs `[…(564)]` (no `only` split) | 6 passed; 221 passed over the three scene files |
| 10 (sphere net) | `npx vitest run tests/renderer/pulseScene.test.jsx -t "front nodes"` | 1 failed: `expected 17 to be 1` (17 fills for 17 front nodes) | 222 passed over the three scene files |
| 11a | `npx vitest run tests/main/auditCache.test.js -t "shard text"` | 1 failed: `expected 46.637 to be less than 20` (MB the parsed events kept of a 40 MB shard) | 74 passed over the audit test files |
| 11b | `npx vitest run tests/renderer/pauseWhenHidden.test.jsx` | failed: `Failed to resolve import "../../src/renderer/pauseWhenHidden.js"` (no pause yet) | 4 passed |
| 14 (found by the steady runs) | `npx vitest run tests/main/perfLib.test.js -t "never projects memory"` | 1 failed: `expected -790 to be 310` (a 300 s run that shrank projected memory below zero) | 57 passed in `perfLib.test.js` |

The watcher tests run against the real file system (FSEvents on macOS) and are retried up to twice, as the existing ones.
