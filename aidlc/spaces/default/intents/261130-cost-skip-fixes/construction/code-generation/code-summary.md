# Code Summary: cost and skip fixes

## What changed

- **US-0065** `src/renderer/Waterfall.jsx`: the cost track reads this intent's entry (`cost.total`) and shows `formatCostPair`; no number means no track. `src/renderer/IntentDetail.jsx` passes `intentCost` instead of the whole ledger. The `perIntent[0]` lookup is gone.
- **US-0066** `src/renderer/PlanDesigner.jsx`: `skipStages` types one line `<command> --skip a,b` for every stage turned off, without Enter; a later toggle clears the earlier line first (Ctrl-U). An effect on the stage map drops stages that are now `SKIP`, so the dashed state clears.
- **US-0512 gaps** (tests only): `tests/main/fixRequest.test.js` checks that a 2,000-character multi-line error becomes one line of 300 characters; `tests/renderer/Timeline.test.jsx` checks that the Fix this tooltip opens below its button with `aria-describedby`.

## Tests

The tests were written first (TDD): `Waterfall.test.jsx` (4 cost cases), `PlanDesigner.test.jsx` (2 new), `fixRequest.test.js` (1 new), `Timeline.test.jsx` (1 new). The targeted run passed: 5 files, 58 tests, with the feature-docs status test. ESLint and Prettier pass on the changed files.

## Docs

US-0065 and US-0066 are marked ✅ Done, for v0.3.36, with their criteria ticked, in the epic status line, the `FEATURES.md` row, and the Progress table in `docs/releases/0.3.36.md`.
