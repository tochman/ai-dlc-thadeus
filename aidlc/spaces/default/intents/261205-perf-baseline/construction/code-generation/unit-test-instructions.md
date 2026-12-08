# Unit Test Instructions: US-0080

- **Framework:** vitest, `main` project (node environment), already configured in `vitest.config.mjs`. No config change.
- **Run this work's tests** from the workspace root:
  ```bash
  npx vitest run tests/main/perfLib.test.js
  ```
- **Scope:** about 20 tests over five parts of `scripts/perf-lib.mjs`: the fixture, `median`, the figures (`memoryOf`, `cpuOf`, `combineRuns`), the baseline file (`renderSection`, `readBaseline`, `writeBaseline`) and `compare`. Each part has a happy path and at least two edge or error cases.
- **Test data:** the fixture tests write to a temporary folder (`fs.mkdtemp` under `os.tmpdir()`) with small sizes (for example 3 intents and 2 journals of 4 KB), and remove it in `afterEach`. `getAppMetrics()` rows are written in the test as plain objects with the fields Electron returns (`type`, `memory.workingSetSize` in KB, `cpu.percentCPUUsage`).
- **Mocking:** none. The library is pure and Electron is not started.
- **Coverage:** `scripts/` is outside the `src/**` coverage floor. The 80% floor over `src/**` is unchanged, since no `src` file changes.
- **Not unit-tested:** `scripts/perf.mjs`, which needs the built app. It is checked by the real run in plan Step 12.
