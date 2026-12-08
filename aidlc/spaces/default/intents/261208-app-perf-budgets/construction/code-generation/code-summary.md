# Code Summary: US-0429

## Files changed

- `scripts/perf-lib.mjs`: `summariseCpuProfile`, `summariseHeap`, `viewSwitchStats`, `checkBudgets`. Also fixes a bug where a run whose memory shrank projected a negative hourly figure.
- `scripts/perf.mjs`: new options `--project`, `--profile`, `--soak`, `--only watcher-churn`, `--check [--steady] [--budgets]`. A regression now sets a failing exit code.
- `src/main/watcher.js`: on macOS, one recursive `fs.watch` replaces chokidar. Linux still uses chokidar (Q6 B).
- `src/main/parsers/audit.js`: audit-shard text is no longer kept in the main heap (Step 11a, added to the plan).
- `src/renderer/pulse/scene.js`: bolt geometry and an offscreen-canvas cache for each restrike, plus a `sphereNet` cache.
- `src/renderer/pauseWhenHidden.js` (new), `main.jsx`, `theme.css`: Bridge's endless animations pause while `document.hidden` (Step 11b, the person's choice). Nothing changes while the window is visible.
- `package.json`: new `perf:check` script.
- `.github/workflows/release.yml`: new verify step, "Perf check (memory and CPU)", which runs `--steady` (Q7 C).
- `docs/perf/profile-2026-12.md`, `budgets.json` and `budgets.md` are new; `baseline.md` is refreshed.

## Figures

| Measure | Before | After |
|---|---|---|
| Project watcher handles (chokidar FSEvents) | 6,125 | 1 `fs.watch` (macOS) |
| Main CPU during file churn | 1.08% | 0.42% |
| Main memory during file churn | 387 MB | 324 MB |
| Strings over 100 KB in the main heap | 265 (32 MB) | 4 (4.5 MB) |
| Astrometrics heavy frame, median | 9.7 ms | 9.9 ms (no change, within noise) |
| Bridge idle CPU, hidden (`--only bridge-hidden`, which fakes `document.hidden`) | 6.8% | 0.63% |
| Bridge idle CPU, shown | 6.22% | 6.17% (unchanged) |
| Memory growth over one hidden hour (soak, before the fixes) | 1.9 MB, ending at 476 MB | not run again |

## Decisions

- Budgets are the measured figures plus 20% (Q2 A). Idle CPU (0.5%) and hourly growth (24 MB) use fixed floors instead, because their measured figures are close to zero. `budgets.md` gives the reason.
- The bolt and sphere cache is kept even though it brings no measurable gain. The profile shows the bolt is not the main cost.
- Linux budgets copy the macOS development values. Recalibrate them from the first CI run.

## Tests

Each test below was written failing first, then made to pass. The outputs from the failing runs are in `tdd-log.md`.

- `perfLib.test.js`: summaries, `checkBudgets`, and the negative-projection bug.
- `pulseObserver.test.js`: six tests for the macOS watcher.
- `pulseScene.test.jsx`: seven tests for the cached bolt.
- `auditCache.test.js`: two heap tests.
- `pauseWhenHidden.test.jsx`: four tests.

Each changed test file passes when run alone, and ESLint and Prettier are clean. The full suite has not been run yet; it runs in Build and Test.

## Steady check

Re-run after the negative-projection fix, it passed (exit 0): idle CPU 0.06% (budget 0.5%), memory 315 MB (budget 381 MB), hour projection 315 MB (budget 381 MB).

## Not done

- Bridge still costs about 6% CPU while visible. In a really minimised window, Chromium's own throttling may already save part of what the pause saves.
- The Cost and Intents view-switch timings are not measured. The worst switch measured is Cost, at 74 ms.
- The app's other chokidar watchers still hold 4,430 handles.
- The local p95 timing budget is tight: the heavy p95 ranged from 17 to 38 ms between runs.
