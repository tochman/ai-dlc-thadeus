# Code Summary — US-0090 Estimated cost for unpriced models

## What changed

- `src/main/reprice.js`: `estimateRate` (opus/sonnet/haiku keyword takes that family's dearest row, anything else the sonnet family, null without a row) and `priceTokensDetailed` → `{ usd, estimated }`. `priceTokens` now includes the estimate. `repriceMap` returns `estimated: [models]`; `repriceModel` gives `source: 'estimate'`. (AC1, AC2, AC4)
- `src/main/parsers/opencodeUsage.js`: a message with no recorded cost is priced with the estimate; the leaf carries `estimatedUsd` (a number, so `addTree` sums it). (AC1, AC2)
- `src/main/parsers/ledger.js`: `costOf` gives `estimated` (from `estimatedUsd`); totals carry `currentEstimated`. (AC3)
- `src/main/parsers/teamInsights.js`: intent rows and groups carry `estimated`. (AC3)
- `src/main/savings.js`: saving hints still price only from a model's own row, so US-1302 NFR2 (no saving from a missing rate) holds.
- `src/renderer/format.js`: `formatUsd(n, { estimated })` prefixes `≈`; `formatCost` and `formatCostPair` pass it on; `estimateTip(c)` gives the `cost.estimate.tip` title. (AC3)
- `src/renderer/CostTab.jsx` (total, row USD cell, Price from via `cost.reprice.source.estimate`) and `src/renderer/VelocityView.jsx` (group cost and cost per story). (AC3)
- `src/shared/locales/{sv,en}.json`: `cost.reprice.source.estimate`, `cost.estimate.tip`. (AC5)

## Tests

- Main: `reprice.test.js` +4 (and adjusted for estimates), `opencodeUsage.test.js` +1, `teamInsights.test.js` +1, `ledger.test.js` shape updated.
- Renderer: `CostTab.test.jsx` +2, `TeamInsights.test.jsx` +1.
- Scoped runs: main 108 passed, renderer 39 passed. Prettier and ESLint clean on the changed files. (AC6)

## Deviations from the plan

- The opencode leaf flag is `estimatedUsd` (number), not `estimated: true`: `addTree` adds numbers and would turn a boolean into 0.
- The Velocity feeder test is in `tests/main/teamInsights.test.js` (`velocity.test.js` covers `velocity.js`), and the Velocity view test in `tests/renderer/TeamInsights.test.jsx`, which renders the group table.
- `savings.js` kept on exact rates (not in the plan) so the existing NFR2 test stays true.
