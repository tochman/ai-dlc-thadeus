# Integration Test Instructions: US-0429

The integration point is the perf harness. It launches the built app with the window hidden and checks the figures against `docs/perf/budgets.json`.

| Check | Command | Runs where |
|---|---|---|
| Full budgets (timing included) | `THADEUS_PERF_HIDDEN=1 npm run perf:check` | Local, required before the pull request (Q7 C) |
| Steady budgets (memory and CPU) | `xvfb-run -a npm run perf:check -- --steady` | CI verify job, blocks the merge |
| Watcher under file churn | `node scripts/perf.mjs --only watcher-churn` | Local, during profiling |
| Bridge hidden versus shown | `node scripts/perf.mjs --only bridge-hidden` | Local, during profiling |
| Built-app end to end | the Playwright suite in `tests/e2e` | CI verify job |

- The test data is this repository's own history (Q3 A). No fixture setup is needed.
- A run that breaks a budget exits non-zero and names each budget that failed.
