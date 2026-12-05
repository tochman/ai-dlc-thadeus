# Code summary: US-0080

## US-0080: measured baseline for memory, startup time and idle CPU (#14, squash for v0.4.2)

- **New:** `scripts/perf-lib.mjs`. Pure, Electron-free logic: `makeFixture` (seeded fixture project: intents with `aidlc-state.md` plus an audit shard each, and journal `.jsonl` files; same seed => byte-identical, every journal line valid JSON), `median`, `memoryOf`, `cpuOf`, `combineRuns`, `renderSection`, `readBaseline`, `writeBaseline` and `compare`.
- **New:** `scripts/perf.mjs`. Builds nothing itself (the npm script builds first); launches `out/main/index.js` through Playwright's Electron launcher with a fixture project, stand-in tools (`tests/e2e/standInTools.js`) and a `settings.json` that opens the fixture, under `THADEUS_E2E_USER_DATA`. Measures startup (launch to the first visible project view element), memory after start, after each enabled `arm-*` block and after 60 s idle, and idle CPU sampled every 5 s over the idle minute; runs three times, reports medians, prints the table with date/commit/platform/machine, compares against `docs/perf/baseline.md` and exits 1 on a regression (startup or peak memory more than 25% over, each failure naming its step). `--write-baseline` writes the current platform's section; a plain run never changes the file. Temporary folders are removed in `finally`. Not unit-tested (needs Electron); verified by the real run below.
- **Changed:** `package.json`: added the `perf` npm script (`electron-vite build && node scripts/perf.mjs`), local-only, not added to any CI workflow.
- **New:** `docs/perf/baseline.md`. First committed baseline, `## darwin` section (MacBookPro15,1, 12 CPUs, 16 GB, commit 577ed63b): startup 542 ms, main/renderer memory after start 147/107 MB, after idle 167/193 MB, idle CPU 1.4%, peak memory 598 MB, plus per-view memory for pulse and freeflight.
- **New:** `tests/main/perfLib.test.js`. 30 tests over the five parts of `scripts/perf-lib.mjs` (fixture, median, figures, baseline file, regression check), each with a happy path and at least two edge/error cases. TDD: every test was written to fail first.
- **Tests run:** `npx vitest run tests/main/perfLib.test.js` — 30 tests, all green. Full suite and lint/format run in Step 13.

## NFR5

- One full run (build plus three runs with their idle minutes) completed in under 6 minutes on this Mac. Target met.
