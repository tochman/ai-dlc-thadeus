# Performance budgets (US-0429 FR3, FR4, NFR4)

`docs/perf/budgets.json` holds the budgets, per platform and build. `node scripts/perf.mjs --check [--steady] [--budgets <name>]` checks a hidden run against them and exits 1 on any breach. The check soaks 300 s, uses the heavy Astrometrics scenario and the fixture project.

## How the figures were set

Measured 2026-12-08 on a MacBookPro15,1 (12 CPUs, 16 GB), commit 2ebbf24e with the US-0429 fixes, one check run each. Budget = figure plus 20%, rounded up.

| Figure | Production | Budget | Development | Budget |
|---|---|---|---|---|
| startupMs | 293 | 352 | 275 | 330 |
| memoryMb (after the 300 s soak) | 320 | 384 | 318 | 381 |
| memoryHourMb (projected to one hour) | at most 320 | 384 | at most 318 | 381 |
| viewSwitchMs (median) | 16.8 | 21 | 15.6 | 19 |
| viewSwitchP95Ms | 79.1 | 95 | 72.9 | 88 |
| pulseFrameMs (heavy, median) | 8.7 | 10.5 | 9.2 | 11.1 |
| pulseFrameP95Ms (heavy) | 17.0 | 21 | 17.7 | 21.3 |

Two figures are too close to zero for a 20% margin to mean anything, so they have a fixed floor instead:

- `idleCpu`: measured 0.06% (hour soak 0.05%). Budget 0.5%: still catches any animation or timer running at idle (the Bridge animations cost 6.4%).
- `memoryGrowthMbPerHour`: the hour soak grew 1.9 MB; the 300 s runs shrank (-104 and -93 MB, garbage collection after startup). The check scales 300 s of growth to an hour (times 12), so 2 MB of noise in one run reads as 24 MB per hour. Budget 24 MB per hour.

## Where each check runs

- **CI** (`verify` job, Linux, xvfb): `npm run perf:check -- --steady`, memory, growth and idle CPU only. Shared CI machines are too noisy for timing.
- **Locally, before every pull request** (required): `npm run perf:check`, all figures, on macOS. A breach blocks the pull request.
- **Production build**: `npm run perf` builds production; `node scripts/perf.mjs --check --budgets production` checks it.

## Linux

The Linux budgets are copies of the darwin development budgets: they could not be measured here. After the first CI run, replace them with that run's printed figures plus 20%, the same way. Never raise a budget only to make a run pass.
