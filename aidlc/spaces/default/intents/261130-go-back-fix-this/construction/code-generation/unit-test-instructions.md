# Unit Test Instructions: US-0511 and US-0512

## Test Framework

- Vitest 5.1.0 (`vitest.config.mjs`): the `main` project (node) for shared helpers, the `renderer` project (jsdom, Swedish locale) for components.

## How to Run This Unit's Tests

US-0511:

```bash
npx vitest run tests/main/quoted.test.js tests/renderer/useAgentAvailability.test.jsx tests/renderer/GoBackDialog.test.jsx tests/renderer/ResumeButton.test.jsx
```

US-0512:

```bash
npx vitest run tests/main/fixRequest.test.js tests/renderer/StoryComments.test.jsx tests/renderer/Timeline.test.jsx
```

Existing test files that the build touches (for example the Pipeline or PlanChange tests) are added to these commands by exact path once the build names them.

## Expected Coverage Targets

- The project's 80% line floor is checked by Build and Test on the full suite, not by these runs.

## Mocking/Stubbing Guidance

- Mock the terminal context: `type` (assert `submit: false`) and `anyBusy`.
- Mock the workflow-busy state for the FR0 reasons, as the ResumeButton tests do.
- Feed STAGE_JUMPED and ERROR_LOGGED as plain event objects; use fake timers for the 10-minute window.

## Test Data

- Inline objects in each test; review file lists such as `review-01.md`, `review-10.md` and an empty folder.

## Test Scope (Standard Strategy)

- quoted: 5 tests (quotes, backslashes, line breaks, control characters, plain text).
- useAgentAvailability: 5 tests (free, busy, waiting, no command, same reason as Resume).
- GoBackDialog and the stage action: 8 tests (offered per status, skipped hidden, unit narrowing, preview label, line typed without Enter, notice within 10 minutes, none after 10 minutes, none without artifacts).
- fixRequest: 7 tests (two-digit names, round 10, fallback to newest, no file, one line, 300 characters, control characters).
- StoryComments and Timeline: 6 tests (Fix this typed, Open the review, unavailable reason, ERROR_LOGGED button).
