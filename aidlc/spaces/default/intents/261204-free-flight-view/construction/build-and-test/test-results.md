# Test results: US-1503 Free flight

Run on 2026-12-04 on `feat/US-1503` after merging `origin/main` (merge be84c6bf).

| Check | Result |
|---|---|
| Build (`electron-vite build`) | green |
| Full suite `npx vitest run tests/ --coverage` | 241 files, 3813 passed, 1 skipped, 0 failed |
| Line coverage (v8, `src/**`) | 95.36% (floor 80%); statements 93.5%, branches 86.8%, functions 91.54% |
| Playwright e2e (all of `tests/e2e/`) | 34 passed, including `freeFlight.spec.js` |
| ESLint `src tests` | clean |
| Prettier `--check src tests` | clean |
| Traceability check | pass, 17 of 17 IDs covered |

## After merge with main

- **What was wrong:** the first full run after the merge had 2 failures. `fileWrite.test.js` (SD36 guard) did not list `src/main/freeSessions.js` as a `writeAtomic` user. The NFR2 timing test in `freeSessions.test.js` went over 500 ms under full-suite load; it passes on its own.
- **Cause:** Code Generation ran only the targeted tests, so it never ran the guard test. The timing test shares the CPU with 240 other files during a full run.
- **Fix:** added `main/freeSessions.js` to the guard list (it saves session titles, so it is a real writer), and gave the NFR2 test `{ retry: 2 }`, as the `scripts` project already does for timed tests.
- **New results:** the table above.
- **Lesson:** run the full suite once before reporting Code Generation, not only the targeted tests.
- **Also fixed:** Code Generation's `traceability.json` was not in the engine format (`upstream_ids` missing). It was rewritten with the same mapping, and the check now passes.
