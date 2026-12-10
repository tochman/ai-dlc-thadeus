# Test Results: US-1506 (first run)

## Build

The Electron app is not rebuilt for a story run. ESLint and Prettier on the 16 changed source and test files: exit 0.

## Unit tests (the plan's commands)

- Main (`promoteRequest`, `promotions`, `freeShare`, `freeSessions`, `ipc`, `i18nKeys`): 280 passed, 0 failed, exit 0.
- Renderer (`FreeFlightView.test.jsx`, jsdom): 39 passed, 0 failed, exit 0.

## Full suite

`npx vitest run tests/ --coverage`: exit 1, with 19 failed tests. When only those 15 files were run again on a quieter machine, 648 passed and 1 failed. The 18 others failed because the machine was loaded: the NFR2 timing run was going at the same time.

The real failure: `tests/main/fileWrite.test.js` SD36 lists the modules that may call `writeAtomic`, and the new `src/main/promotions.js` was not on it. In-stage fix: `promotions.js` was added to the list with a comment naming US-1506 FR3.3. The test passes now (17 of 17).

Because the run failed, no coverage report was written. The 80% floor is measured on the next run.

## NFR2: free share load time

A probe on this repository's own journal (248 sessions, 57,592 turns, 108 MB) took 28,843 ms for reading the journals, building the turns and grouping them by week. The target is 1 s, so it is **Not Met**. The full suite was running at the same time, but that alone does not explain the gap.

## Loop-Back Log

### Loop-back 1 — 2026-12-10T11:30:00+01:00

- **Diagnosis:** `freeShare()` in `src/main/ipc.js` reads and parses every journal in full each time it is called. With 57,592 turns this takes about 29 s, against NFR2's 1 s.
- **Root-cause stage:** code-generation (the approach chosen for FR4.1).
- **Planned fix:** keep each journal's turns in a cache keyed by file size and modified time, so only new or grown journals are read again. Test it with a fake file system: hit, miss on growth, miss on a new file, a removed file dropped. Measure again with the probe.
- **Estimated impact:** effort small (one cache plus tests); financial cost none; risk low (a journal that changes without its size or time changing would show stale numbers).
- The person chose "Retry with fix".

# Test Results: second run (after loop-back 1)

- Full suite `npx vitest run tests/ --coverage`: exit 0, every test passed. Line coverage 95.78% (statements 93.91%, branches 87.32%, functions 91.74%), above the 80% floor. New and changed files: `promoteRequest.js`, `promotions.js`, `freeShare.js` and `freeShareCache.js` 100%, `freeSessions.js` 99.06%, `FreeFlightView.jsx` 97.22%.
- The plan's main command: 302 of 302 passed (Code Generation's run after loop-back 1). ESLint and Prettier: clean.
- NFR2, measured by the probe on this repository's journal (248 sessions, 57,594 turns, 466,627 lines): first call 1.4 s, repeated call 0.09 s. The first call is over the 1 s target, so it is **Not Met**. About 1.1 s of it is parsing the journal lines. The probe used an empty context (no audit turns).

## Loop-Back Log (continued)

### Loop-back 2 — 2026-12-10T13:40:00+01:00

- **Diagnosis:** after loop-back 1, the free share's first load takes 1.4 s (target 1 s), and a repeat load 0.09 s. About 1.1 s is parsing 466,627 journal lines into the in-memory cache after a restart.
- **Root-cause stage:** code-generation (the in-memory-only cache chosen in loop-back 1, Step 21).
- **Planned fix:** keep each journal's turns on disk in an index, keyed by journal size and modified time, beside the list's existing journal index (`readJournals` `indexDir`). After a restart, the share reads the index and parses only new or grown journals. Measure again with the probe after a fresh process start.
- **Estimated impact:** effort medium (a file writer, its place on the allowed-writers list, tests); financial cost none; risk low to medium (the index file changes often; a journal that changes without its size or time changing would leave the index stale).
- The person chose "Retry with fix".

# Test Results: third run (after loop-back 2)

- Full suite `npx vitest run tests/ --coverage`: exit 0. 265 files; 4,422 passed, 1 skipped, 0 failed. Line coverage 95.8%, above the 80% floor. `freeShareCache.js`, `promotions.js`, `promoteRequest.js` and `freeShare.js` 100%, `freeSessions.js` 99.06%, `FreeFlightView.jsx` 97.22%.
- The plan's commands: main 309 of 309, renderer `FreeFlightView.test.jsx` 39 of 39 (jsdom, a DOM emulator, not a real browser).
- ESLint and Prettier on the changed source and test files: exit 0.
- NFR2 (probe on this repository's journal, 248 sessions, 57,597 turns, empty context): first load after a restart with the saved index 0.046 s (**Met**); the very first load with no index 1.72 s (**Not Met**: every journal has to be parsed once).

## Accepted failure

NFR2 is not met for the very first load on a machine (1.72 s against 1 s). Every later load, including after a restart, takes 0.046 s. The person chose "Accept failure" at the third run (2026-12-10).
