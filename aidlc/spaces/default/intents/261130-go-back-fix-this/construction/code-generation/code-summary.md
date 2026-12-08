# Code Summary: Go back here and Fix this

**Collaborator:** aidlc-developer-agent

## What was built

- **Shared (FR0, FR0.1):** `quoted()` and `oneLine()` moved to `src/shared/quoted.js` (planChange.js re-exports them). `useAgentAvailability()` gives one answer to "can the agent take a line now, and if not, why"; ResumeButton, Go back here and Fix this all use it.
- **US-0511 Go back here (#187):** stage rows that are done, waiting or running offer Go back here (not skipped or not-started ones, and only for the active intent in flight). The LCARS dialog takes an instruction and an optional unit, previews the later files the app expects to be redone, and types `/aidlc --stage <slug> [--unit <u>] "<instruction>"` into the agent tab without Enter. A STAGE_JUMPED for that stage within 10 minutes shows the invalidated artifacts it names.
- **US-0512 Fix this (#188):** each standing NOT-READY finding gets Fix this, which types `/aidlc "Fix the NOT-READY findings in <review file>"` (round's `review-NN.md`, else the newest, else the stage name). Open the review is disabled with a reason when there is no file. ERROR_LOGGED rows in the Timeline get Fix this with the error cut to one line of 300 characters.

## Shortcut

- The preview of later files is the app's expectation from the stage folders, labelled as such; AI-DLC's jump decides what is really invalidated, and the notice after the jump shows that.

## Files changed

- New: `src/shared/quoted.js`, `src/shared/fixRequest.js`, `src/renderer/useAgentAvailability.js`, `src/renderer/GoBackDialog.jsx`.
- Changed: `src/shared/planChange.js`, `src/renderer/ResumeButton.jsx`, `Pipeline.jsx`, `IntentDetail.jsx`, `StoryComments.jsx`, `Timeline.jsx`, `src/main/teamActivity.js` (findings carry their unit), `src/shared/locales/sv.json`, `en.json`.
- Tests: `tests/main/quoted.test.js`, `tests/main/fixRequest.test.js`, `tests/renderer/useAgentAvailability.test.jsx`, `GoBackDialog.test.jsx`, `StoryComments.test.jsx`, `Timeline.test.jsx`.

## Test results

- Targeted run: 7 files, 71 tests, all green. ESLint and Prettier clean on the changed files.
- Full suite and coverage run in Build and Test.
