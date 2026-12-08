# Unit Test Instructions: US-0428

## Setup

vitest 5.1.0, already configured in `vitest.config.mjs` (projects `main`, `renderer`). Nothing to install.

## Run this work's tests

During the TDD loop, run only the test being worked on:

```bash
npx vitest run tests/main/profileTrace.test.js
npx vitest run tests/main/perfLib.test.js
```

For each Part B fix, its renderer test by exact path, for example:

```bash
npx vitest run tests/renderer/<fix test file>.test.js
```

The perf scenarios are not unit tests; they run with `npm run perf` (hidden window, device scale 2).

## Expected coverage

The project floor is 80% line coverage over `src/**`. Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`), not these scoped runs. `src/main/profileTrace.js` should be fully covered by its own test.

## Mocking

- `profileTrace`: inject a fake `contentTracing` (`startRecording`, `stopRecording` as `vi.fn()` returning promises), a fake env object and a fake logger. No Electron import in the test.
- `perf-lib`: feed plain arrays shaped like `app.getAppMetrics()` (`{ type, cpu: { percentCPUUsage } }`).
- Renderer fixes: a stub 2D context that counts calls (`shadowBlur` sets, gradient creations, canvas creations).

## Test data

Small inline fixtures only. Trace files go to `.traces/` (git-ignored) and are never used as test input.
