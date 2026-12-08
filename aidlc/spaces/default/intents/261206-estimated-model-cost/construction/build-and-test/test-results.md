# Test Results — US-0090

Run 2026-12-06 on branch `fix/US-0090`.

| Check | Command | Result |
|---|---|---|
| Full suite + coverage | `npx vitest run tests/ --coverage` | 249 files, 4049 passed, 1 skipped, 0 failed |
| Line coverage | (same run, v8, `src/**`) | 95.56% lines (floor 80%) |
| ESLint | `npx eslint .` | clean |
| Prettier | `npx prettier --check .` | clean |

## Story tests (9 new, each seen failing first)

- `tests/main/reprice.test.js`: an unknown opus model gets the opus family price and is marked estimated; an opencode model (`gpt-5`) gets the sonnet price and is marked estimated; a priced model is unchanged and not estimated; an empty table gives `null`.
- `tests/main/opencodeUsage.test.js`: a row with recorded cost 0 and an unpriced model gets an estimated cost.
- `tests/main/teamInsights.test.js`: a Velocity group with estimated cost carries the estimate mark.
- `tests/renderer/CostTab.test.jsx` (2): estimated cost shows `≈`, "estimate" under Price from, and the tooltip; confirmed cost shows neither.
- `tests/renderer/TeamInsights.test.jsx`: the Velocity cost cell shows `≈` and the tooltip.

## Loop found in this stage

The first full run had 1 failure: `tests/renderer/noNativeTitle.test.jsx` (US-0414 FR2.1). The estimate hover used a native `title=`. It was switched to the app's `Tooltip`. The second full run, shown above, is green.
