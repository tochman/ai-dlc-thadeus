# SLO configuration: v0.4.9 fixes

There is no service to run an SLO against. The objectives are the perf budgets that `npm run perf:check` measures in the built app, checked before each release:

| Indicator | Objective | Window |
|---|---|---|
| `freeFlightShowMs` / `freeFlightReloadMs` | At or under budget (64 / 61 ms) in 100% of release checks | Each release candidate |
| `freeFlightMainHeapMb` | At or under 12 MB in 100% of release checks | Each release candidate |
| `pulseFrameP95Ms` | Astrometrics p95 frame at or under 21.3 ms in 100% of release checks | Each release candidate |
| `startupMs`, `viewSwitchP95Ms` | At or under budget (330 / 88 ms) | Each release candidate |

Error budget: a breach that also shows on unchanged `main` is noise, as the person decided for this intent; a breach only on the branch blocks the release PR until it is fixed or the person accepts it.
