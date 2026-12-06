# Build and Test Summary — US-0090

**Result:** ready. The full suite passes (4049 tests), lines are at 95.56% (floor 80%), and ESLint and Prettier are clean.

| Acceptance criterion | Evidence |
|---|---|
| opencode model with no price gets an estimate, marked | reprice + opencodeUsage tests |
| Claude model with no price gets an estimate, marked | reprice test (unknown opus model) |
| Estimate shown as an estimate in Cost and Velocity | CostTab + TeamInsights renderer tests (`≈` and Tooltip) |
| Real price unchanged, shown as confirmed | reprice test; renderer tests check no mark |
| Text through `t()` in sv and en | `cost.reprice.source.estimate` and `cost.estimate.tip`; i18nKeys test |
| Failing test first; existing suite green | 9 tests seen red first; full suite green |

Kept as it was: saving hints use only real prices (US-1302 NFR2).

Owed by hand: look at Cost and Velocity in the built app with an opencode session open.
