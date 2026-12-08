# Test Results: US-0306

Run on `feat/US-0306` after merging `origin/main` (08681881), 2026-12-03. Command: `npx vitest run tests/ --coverage`.

| Run | Files | Tests | Result |
|---|---|---|---|
| 1 | 226 | 3566 passed, 1 failed, 1 skipped | red: `theme.test.js` found amber in `.dag-minimap-view` |
| 2 | 226 passed | 3567 passed, 1 skipped | green, exit 0, 462 s |

**Fix between runs (in-stage, attempt 1):** the minimap's view frame used `var(--amber)`; amber is kept for the mark and the focus ring. Changed to `var(--steel-light)` in `src/renderer/theme.css`.

## Coverage (v8, `src/**`)

| | Statements | Branches | Functions | Lines |
|---|---|---|---|---|
| All files | 93.21% | 86.47% | 91.23% | **95.04%** (floor 80%) |
| `parsers/units.js` | 97.43% | 91.42% | 93.33% | 100% |
| `BoltDag.jsx` | 98.03% | 86.4% | 100% | 99.17% |

## Lint and build

ESLint clean, Prettier clean, `npm run build` clean.

## Merge with main

`origin/main` (US-0310, #215) was merged in before these runs, so the green result holds against the current `main`. The only conflicts were in the app's token and usage logs; the live copies were kept.

## Known gap

The failed node state has its style and label, but no test drives it from data: `unitStatuses` never returns `failed` today.
