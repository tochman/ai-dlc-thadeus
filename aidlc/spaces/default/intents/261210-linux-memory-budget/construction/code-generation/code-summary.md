# Code Summary: US-0094

Brings idle memory in main back down after US-1506. The Linux budget (381 MB in `docs/perf/budgets.json`) is unchanged.

## Changes

- `src/renderer/FreeFlightView.jsx`: frameworks load with the list and the share, once each time the view is shown. Before, they loaded on mount even while the view was hidden, so main summarised every intent and feature at startup.
- `src/main/freeShareCache.js`: the module-level `caches` Map is gone. Between calls, turns are kept only in the on-disk index (`indexDir`), not in memory.
- Tests:
  - `tests/renderer/FreeFlightView.test.jsx`: no frameworks call while hidden; one call when shown.
  - `tests/main/freeShareCache.test.js`: a changed journal is read again when there is no index. Three older tests now use `indexDir` and check the same things.

## Evidence

| Run | main idle | renderer idle | memoryMb |
|---|---|---|---|
| Before (macOS, `npm run perf:check -- --steady`) | 202.35 | 139.77 | 342.13 |
| After | 150.93 | 119.18 | 270.11 |

- Red runs:
  - "expected vi.fn() to not be called at all, but actually been called 1 times"
  - "expected [ 1000 ] to deeply equal [ 2000 ]"
- Green: 40/40 (renderer file), 13/13 (main file).
- ESLint and Prettier pass on the four changed files.

## Open

- The Linux CI figure is not measured yet; it comes from the PR's perf check in Build and Test.
- The two causes were not measured separately.
- The full suite runs in Build and Test.
