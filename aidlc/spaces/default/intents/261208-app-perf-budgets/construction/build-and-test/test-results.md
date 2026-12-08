# Test Results: US-0429

Run on 2026-12-08, on `feat/US-0429`, macOS. `origin/main` has no commits that the branch lacks, so no merge with main was needed.

## Build

The development build succeeded, inside `npm run perf:check`.

## Unit and component tests

`npx vitest run tests/ --coverage`

- **First run:** 257 files passed and 1 failed. The failing test was `ProjectView.test.jsx > the choice screen opens the real Spec Kit setup for a missing Spec Kit`. Run alone, that file passed 31 of 31. It touches no file this story changed, so this is a timing flake under full-suite load.
- **Second run:** 258 of 258 files passed: 4,184 tests passed and 1 was skipped.
- **Coverage (all files):** statements 93.85%, branches 87.16%, functions 91.79%, lines 95.66%. The floor is 80% lines.

## Lint and format

- `npx eslint .`: no findings.
- `npx prettier --check .`: all files pass.

## Perf check (local, full)

`THADEUS_PERF_HIDDEN=1 npm run perf:check` (development build, darwin) printed "No regression vs baseline." Every budget passed:

| Budget | Actual | Limit |
|---|---|---|
| startupMs | 297 | 330 |
| idleCpu (%) | 0.06 | 0.5 |
| memoryMb | 318.41 | 381 |
| memoryHourMb | 318.41 | 381 |
| memoryGrowthMbPerHour | -1,257 (memory shrank during the run) | 24 |
| viewSwitchMs | 16.6 | 19 |
| viewSwitchP95Ms | 41.4 | 88 |
| pulseFrameMs | 8.1 | 11.1 |
| pulseFrameP95Ms | 16 | 21.3 |

The steady check run during Code Generation also passed (exit 0).

## Not run here

- The Playwright end-to-end tests. They run in the CI verify job, which launches the app, and this machine never opens the app visibly.
- The CI steady perf check on Linux. Its first CI run calibrates the Linux budgets.
