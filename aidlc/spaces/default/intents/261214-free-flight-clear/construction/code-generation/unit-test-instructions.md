# Unit Test Instructions: US-0096

- **Framework:** vitest 5.1.0, project `main` (node). No new configuration.
- **Run this work's tests (from the workspace root):**
  `npx vitest run --project main tests/main/freeSessions.test.js tests/main/journalBackfill.test.js tests/main/turnKind.test.js`
- **TDD loop:** run only the test being worked on (`-t '<name>'`); the full suite runs once in Build and Test.
- **Tests (4):** split journal lists the later session as free (AC1); the `/aidlc` session stays hidden (AC2); backfill skips every named session (AC3); split session key resolves for title, timeline and promotions (AC4).
- **Test data:** small inline JSONL fixtures in temp folders, shaped like the visinv journal (`harnessSessionId`, `prompt` with `command: "/aidlc"`, `path` lines). No real user data in the repo.
- **Mocking:** none beyond the temp file system the existing tests use.
- **Coverage:** the project floor is 80% line coverage over `src/**`; Build and Test checks it on the full suite.
