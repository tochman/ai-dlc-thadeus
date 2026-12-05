# Test Results: US-0083

Run on 2026-12-05 on `feat/US-0083`. `main` had moved by three `.thadeus` sync commits only, with no code change.

| Check | Result |
|---|---|
| Full suite `npx vitest run tests/ --coverage` | 3,907 passed, 2 failed, 1 skipped (3,910) in 246 files |
| ESLint `src tests scripts` | clean |
| Prettier `--check .` | clean |
| New and changed tests (6 files, from Code Generation) | 114 passed |
| End-to-end `tests/e2e` (from Code Generation) | 33 of 34; `speckitLayout` L6 failed while closing the app and passes alone |
| `npm run perf`, idle CPU | 1.15% (baseline 1.5%, target under 2%) |

## Failures, accepted by the person

1. `tests/main/freeSessions.test.js` "NFR2: 200 sessions with 5 MB in total list in under 500 ms" failed on its first run and both retries. This is the timing test known to fail under load since US-0081. US-0083 does not touch `freeSessions.js`.
2. `tests/renderer/SpeckitRules.test.jsx` "shows the constitution read-only, with a `<script>` line as text (NFR5.1)" failed in the full run. It passed 3 of 3 runs alone. It waits on the markdown that loads on demand since US-0082. US-0083 does not touch `SpeckitRules`.

The person chose Accept failure. Both tests are now story US-0086 in `docs/features/epic-00-fixes.md`.

## Loop-Back Log

None.
