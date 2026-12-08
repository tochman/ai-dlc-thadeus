# Unit Test Instructions: US-0429

## Framework

vitest 5.1 (`vitest.config.mjs`, projects `main` and `renderer`). Nothing new to install. The runner is ready: check it with the first command below before the first Red step.

## Commands (run from the workspace root)

- Perf budgets and profile helpers: `npx vitest run tests/main/perfLib.test.js`
- Project watcher: `npx vitest run tests/main/watcher.test.js tests/main/pulseObserver.test.js`
- Lightning and scene: `npx vitest run tests/renderer/pulseScene.test.jsx tests/renderer/pulseStrikeLag.test.jsx tests/renderer/PulseView.test.jsx`

During the TDD loop, run only the test being worked on. The full suite runs once before Build and Test is approved.

Perf scenarios (not unit tests, run hidden on the built app): `npm run perf -- --only watcher-churn`, `npm run perf -- --only astrometrics-heavy`, `npm run perf:check`.

## Expected coverage

About 25 new tests: perf-lib about 12, watcher about 6, bolt cache about 6. The 80% line-coverage floor applies to the whole project; Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`). The commands above are not coverage gates.

## Mocking

- Watcher: mock `node:fs` `watch` and `process.platform` (darwin vs linux); use a temporary folder for real-file cases.
- Scene: the existing canvas stub in the renderer tests; count `boltPath` calls and offscreen draws over many frames.
- perf-lib: small hand-written CDP profile and heap summary objects; no app launch.

## Test data

Inline objects in the test files. The real profile uses this repository as its project (`--project .`).
