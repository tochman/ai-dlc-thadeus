# Unit Test Instructions: US-1507

TDD: each behaviour starts with a failing test. During the loop, run only the test file being worked on.

- `npx vitest run tests/main/freeSessions.test.js`: a session with any AI-DLC or Spec Kit turn is not listed, a session with only free turns is, and the total sums only listed sessions (S0); no stamp title (S1).
- `npx vitest run tests/renderer/FreeFlightView.test.jsx`: drawer rows with the intents classes, selection and details, title to the second, branch once, same-minute sessions differ, newest first, "–" with the intents tooltip, Open and total still work (S2–S5).
- `npx vitest run tests/main/i18nKeys.test.js`: the same keys in Swedish and English (S6).
- Before the stage closes: `npx vitest run --project renderer`, then ESLint and Prettier on the changed files. The full suite runs once in Build and Test.
- Each new test covers the happy path and at least two edge cases: no sessions, a session with no files, and no saved title.
