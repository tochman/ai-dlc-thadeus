# Test Results: US-0082

## Run 1 (2026-12-05, full suite with coverage)

- **Command:** `npx vitest run tests/ --coverage`
- **Result:** 3,883 passed, 7 failed and 1 skipped, out of 3,891. 4 of 245 files failed.
- **ESLint** (`src tests scripts`): clean.
- **Prettier** (`--check .`): clean.

### Failures

- **`tests/renderer/AppAlerts.test.jsx`, 3 tests:** "Vilken fil?" is not found. The text is markdown, and the markdown now loads on demand inside the reader. The tests don't wait for it.
- **`tests/renderer/TokenDetail.test.jsx`, 2 tests:** `token-view` is not found. `TokenView` is now loaded on demand in `IntentDetail`.
- **`tests/renderer/VelocityView.test.jsx`, 1 test:** the intent's Velocity tab. `IntentVelocity` is now loaded on demand.
- **`tests/main/freeSessions.test.js`, the 200-session timing test:** this is the known load-dependent failure from US-0081. US-0082 doesn't touch this code.

The 6 renderer failures also fail when those 3 files run alone, so they are not load-dependent. Code Generation ran only the files that import the lazy views directly. These tests reach the views through other components.

## Loop-Back Log

| # | Date | From | To | Cause | Fix |
|---|---|---|---|---|---|
| 1 | 2026-12-05 | Build and Test | Code Generation | 6 renderer tests in 3 files don't wait for views that now load on demand | In those 3 files: wait for the view (`findBy…`) and load the module once in `beforeAll`, as in the 8 files already fixed. No assertion is removed or loosened. |

## Run 2 after loop-back 1 (2026-12-05, full suite with coverage)

- `npx vitest run tests/ --coverage`: **3,890 passed, 1 skipped, 0 failed** (245 of 245 files). The 200-session timing test also passed this run.
- Coverage (v8, `src/**`): lines 95.41%, statements 93.56%, branches 86.89%, functions 91.57%. Floor 80% held.
- ESLint (`src tests scripts`): clean. Prettier (`--check .`): clean.
- From Code Generation: built-app end-to-end tests 34/34 unchanged; `tests/main/bundleSize.test.js` passes against the build (main bundle 1,864,472 bytes, under 2,097,152).
- `npm run perf`: startup 560 ms vs 910 ms baseline, "No regression vs baseline"; idle main memory 182 MB vs 166 MB.
