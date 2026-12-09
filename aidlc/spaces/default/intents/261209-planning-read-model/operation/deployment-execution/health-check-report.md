# Health check report: US-0610

There is no running service to check. Health for a desktop release is the release smoke test (`smoke-test-results.md`) and the perf budgets:

| Check | Result |
|---|---|
| `npm run perf:check` | Every budget passed. viewSwitchP95Ms 19.5 (budget 88), heap 11.63 MB (budget 12), startupMs 324 (budget 330). |
| Full suite, ESLint, Prettier | Green. Lines at 95.77%. |
| Built-app e2e | 33 passed. The known flaky frame test passed on rerun. |

Watch: startupMs is within budget but 32% above the stored baseline.
