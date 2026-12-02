# Test Results: US-0310

| Run | Command | Result |
|---|---|---|
| Targeted, main | `npx vitest run --project main tests/main/spans.test.js` | 24/24, exit 0 |
| Targeted, renderer | `npx vitest run --project renderer tests/renderer/Waterfall.test.jsx tests/renderer/Timeline.test.jsx` | 49/49, exit 0 |
| Full suite, first run | `npx vitest run tests/ --coverage` | 3545 passed, 2 failed, 1 skipped (225 files), exit 1 |
| Two flaky tests fixed | `npx vitest run tests/main/thadeusSync.test.js tests/renderer/SpeckitFeatures.test.jsx` | 43/43, exit 0 |
| Full suite, after the fix | `npx vitest run tests/ --coverage` | 3547 passed, 1 skipped (225 files), exit 0 |
| Lint | ESLint and Prettier on the changed files | clean |

The first run had two load flakes in files this story does not touch. Both are fixed at the person's request (Request Changes):

- `thadeusSync.test.js`: under load the watcher scans a new folder late, so the wait was raised from 3 s to 10 s, with a 15 s test timeout.
- `SpeckitFeatures.test.jsx`: the count effect runs after the list paints, so the `show` helper now waits for `onMeta` before it returns. This also covers the sibling tests that use `show`.

Coverage (v8, full run): lines 94.83% (14676/15475), statements 93%, branches 86.38%, functions 90.92%. The floor is 80% lines: met.
