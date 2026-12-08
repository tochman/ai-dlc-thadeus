# Unit Test Instructions: US-0081

- **Framework:** vitest, `main` project (node environment), already configured in `vitest.config.mjs`. No config change.
- **Run this work's tests** from the workspace root, one file during the TDD loop:
  ```bash
  npx vitest run tests/main/freeSessions.test.js
  ```
- **Scope:** about 20 new tests in `tests/main/freeSessions.test.js`, covering four parts:
  - `compactLine`
  - the incremental read
  - the saved index
  - `lastTurnFree`

  Each part has a happy path and at least two edge or error cases. Every existing test in the file stays unchanged and green, including the 200-session timing test.
- **Test data:** a temp folder (`fs.mkdtemp` under `os.tmpdir()`) with a `.thadeus/journal/` of a few small `.jsonl` files, and a separate temp `indexDir`. Both are removed in `afterEach`. Appends use `fs.appendFile`. A replaced file is made by writing a new file and renaming it over the old one.
- **Counting reads (NFR1):** `vi.spyOn` on `node:fs` promises `open` and `readFile`, restored in `afterEach`.
- **Restart:** `vi.resetModules()` plus a fresh dynamic `import()` of `src/main/freeSessions.js` gives an empty module cache with the same index on disk.
- **Mocking:** none beyond the read counters. The real file system is used.
- **Coverage:** `src/main/freeSessions.js` falls under the 80% floor over `src/**`. The new code is covered by the tests above.
- **Loop-back 1:** the new tests for plan Steps 13–16 go in the same file and run the same way. The summary test compares `classifyTurns` over the summary with `classifyTurns` over the full lines. Step 17 runs the full suite twice, as a check under load, after the loop is done.
- **Then, once:** run the IPC tests that touch Free flight (`npx vitest run tests/main/ipc*.test.js`). Run the full suite once before Build and Test is approved, not during the loop.
