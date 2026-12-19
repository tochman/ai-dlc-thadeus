# Health check report: v0.4.9 fixes

There is no running service to check. Health for a desktop release is the release smoke test (`smoke-test-results.md`) and the perf budgets:

| Check | Result |
|---|---|
| Full suite with coverage (run 3) | 4522 passed, 1 skipped. Lines 95.83%. |
| ESLint, Prettier | Clean. |
| `npm run test:visual` | 4/4 on a fresh build. |
| `npm run perf:check` (run 2, not rerun) | Breaches on the branch and on unchanged `main`; the person accepted them as noise. |

Watch at the `.dmg` check: `freeFlightMainHeapMb` (13.24 MB on the branch against 12.08 MB on `main`, budget 12) and `pulseFrameP95Ms` (22.7 against 21.2, budget 21.3).
