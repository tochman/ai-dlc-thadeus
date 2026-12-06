# Integration Test Instructions — US-0090

No new integration tests. The chain from the rate table through `repriceMap` / `opencodeUsage` / `teamInsights` to the Cost and Velocity views is covered by the main and renderer tests that the full suite runs: `npx vitest run tests/ --coverage`.

Check by hand in the built app: open a project that has an opencode session, or a Claude model missing from `model-rates.json`. Cost should show an `≈` amount with the estimate tooltip, and Price from should say estimate. Velocity should show `≈` on the cost cells of that group.
