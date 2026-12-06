# Unit Test Instructions — US-0427

Methodology: TDD. During the loop run only the test being worked on; run the full suite once before Build and Test is approved.

## Unit-scoped commands

- Scene: `npx vitest run --project renderer tests/renderer/pulseScene.test.jsx`
- View: `npx vitest run --project renderer tests/renderer/PulseView.test.jsx`
- Store: `npx vitest run --project main tests/main/pulse.test.js`
- One test: add `-t "<test name>"`.

New renderer tests must be `.jsx` (the renderer project only picks up `tests/renderer/**/*.test.jsx`). A main test that measures wall-clock time goes in the `TIMED` list in `vitest.config.mjs`. Prefer counting calls (stub ctx, spies) over timing.

## Fixtures

- `stubCtx()` in `pulseScene.test.jsx` records canvas calls; use it for stroke, blur and measure counts.
- The 200-session fixture is built inside the test (200 agents, long touch history over many files); no file fixture is added.
- `PulseView.test.jsx` fakes Date and rAF; reuse it for the loop and the 30 fps cap.

## Perf

- `npm run perf` builds the app and runs `scripts/perf.mjs` (Playwright, built Electron app). Run it before any change (Step 2) and after (Step 21). It compares against `docs/perf/baseline.md` and exits 1 on a regression.

## Before Build and Test approval

- `npx vitest run tests/ --coverage` (80% line floor), `npx eslint .`, `npx prettier --check .`
