# Unit Test Instructions: US-1505

## Framework

vitest 5.1.0, projects `main` (node) and `renderer` (jsdom, Swedish locale), set up in `vitest.config.mjs`. No new configuration.

## Commands (run from the workspace root)

During the TDD loop, run only the file being worked on, for example:

```
npx vitest run --project main tests/main/spans.test.js
```

This story's main-side tests:

```
npx vitest run --project main tests/main/spans.test.js tests/main/agentPermissionAdapter.test.js tests/main/journal.test.js tests/main/git.test.js tests/main/freeSessions.test.js tests/main/ipc.test.js tests/main/i18nKeys.test.js
```

This story's renderer tests:

```
npx vitest run --project renderer tests/renderer/Waterfall.test.jsx tests/renderer/AgentTree.test.jsx tests/renderer/Replay.test.jsx tests/renderer/replayHelpers.test.jsx tests/renderer/FreeFlightView.test.jsx
```

## Coverage

The project floor is 80% line coverage (v8, over `src/**`). Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`), not on these commands. New modules (`journalSpans.js`, `AgentTree.jsx`) should be covered well above 80% by their own tests.

## Mocking and test data

- The span builder is pure: feed it lines from `tests/fixtures/journal/spans/` and a fixed `nowMs`.
- The 5 MB performance test generates its lines in memory.
- `git.js` and `freeSessions.js` tests use temporary folders inside the test run, as the existing tests do.
- IPC tests use the existing handler harness in `tests/main/ipc.test.js`.
- Renderer tests mock `window.bridge.freeFlight.timeline` and use fake timers for live updates.
