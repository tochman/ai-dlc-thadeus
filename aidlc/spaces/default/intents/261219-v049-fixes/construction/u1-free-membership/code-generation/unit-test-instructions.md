# Unit Test Instructions: U1 u1-free-membership

## Framework

vitest 5.1.0, `main` project (node) from the existing `vitest.config.mjs`. Nothing to install or configure.

## Run this unit's tests

From the workspace root:

```bash
npx vitest run --project main tests/main/journal.test.js tests/main/agentAdapters.test.js tests/main/journalBackfill.test.js tests/main/turnKind.test.js tests/main/freeQualification.test.js tests/main/freeSessions.test.js tests/main/journalPrivacy.test.js
```

During the TDD loop run only the file being worked on, for example `npx vitest run --project main tests/main/turnKind.test.js`.

## Expected coverage

The project's 80% line floor (v8, `src/**`) is measured by Build and Test on the full suite; this unit's run does not judge it. Each requirement FR1.1 to FR1.7, NFR2 and NFR3 has at least one test (minimal strategy).

## Mocking and test data

- git: stub the head reader and commit range the modules already take as injectable functions; no real repository needed.
- Journals, transcripts and the saved index: small inline fixtures written to a temp folder under the test's own `os.tmpdir()` dir, as the existing tests do.
- Privacy (NFR3): assert that fixture prompt text and command text never appear in written lines or the index.
