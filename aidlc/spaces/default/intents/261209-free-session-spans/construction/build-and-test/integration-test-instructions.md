# Integration Test Instructions: US-1505

The boundaries this story crosses, and the tests that cover them. All run in vitest: main-side tests in Node, renderer tests in jsdom. None run in a real browser engine.

| Boundary | Test file | Runs in |
|---|---|---|
| Hook event → journal line with `toolId` | `tests/main/agentPermissionAdapter.test.js`, `tests/main/journal.test.js` | Node |
| Journal file → `readSessionLines` → `buildJournalSpans` | `tests/main/freeSessions.test.js`, `tests/main/spans.test.js` (fixture `tests/fixtures/journal/spans/two-turns.jsonl`) | Node |
| git log (`%ct`) → commits with time | `tests/main/git.test.js` | Node |
| IPC `freeflight:timeline` → `{status, spans, commits, rebuilt}` | `tests/main/ipc.test.js` | Node |
| Data → Timeline tab (waterfall, agent tree, Replay) | `tests/renderer/FreeFlightView.test.jsx`, `Waterfall.test.jsx`, `AgentTree.test.jsx`, `Replay.test.jsx`, `replayHelpers.test.jsx` | jsdom |

## Run

```
npx vitest run --project main tests/main/spans.test.js tests/main/journal.test.js tests/main/freeSessions.test.js tests/main/ipc.test.js tests/main/i18nKeys.test.js
npx vitest run tests/main/agentPermissionAdapter.test.js tests/main/git.test.js
npx vitest run --project renderer tests/renderer/Waterfall.test.jsx tests/renderer/AgentTree.test.jsx tests/renderer/Replay.test.jsx tests/renderer/replayHelpers.test.jsx tests/renderer/FreeFlightView.test.jsx
```

The second line has no `--project`: those two files belong to the `scripts` project.

## Data

Fixtures are synthetic journal lines with whitelisted fields only (no prompts, no file contents). Git is stubbed. Each test builds its own temporary journal directory.

## Not covered here

The Timeline tab in the built app (Electron, Chromium) is checked by hand: open a free session with subagents, watch the waterfall and tree grow while it runs, play Replay. The Playwright end-to-end suite has no Timeline test yet.
