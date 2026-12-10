# Performance Test Instructions: US-0094

`npm run perf:check -- --steady`. The pass criterion is memoryMb and memoryHourMb at or under the budget in `docs/perf/budgets.json` for the platform (Linux 381 MB). It is checked in CI on every PR.
