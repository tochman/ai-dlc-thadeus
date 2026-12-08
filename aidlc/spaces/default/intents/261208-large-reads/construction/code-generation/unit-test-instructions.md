# Unit Test Instructions: US-0216 Large reads

- **Framework:** vitest 5.1 (`vitest.config.mjs`): `main` project in Node, `renderer` project in jsdom (Swedish locale). No new configuration.
- **Runner check, before the first Red:** `npx vitest run tests/main/tokenHistory.test.js tests/renderer/TokenDetail.test.jsx`

## Commands (from the repo root)

- Reader: `npx vitest run tests/main/largeReads.test.js tests/main/tokenHistory.test.js`
- IPC handler: `npx vitest run tests/main/ipc.test.js -t "largeReads"`
- Section: `npx vitest run tests/renderer/TokenDetail.test.jsx`
- Locale keys: `npx vitest run tests/main/i18nKeys.test.js`

## Coverage

The 80% line floor applies to the whole project and is checked by Build and Test on the full suite (`npx vitest run tests/ --coverage`). These targeted runs do not judge it, and its threshold is never changed.

## Mocking and test data

- Transcripts: write fixture JSONL files into a temp folder used as `projectsDir`, with assistant rows carrying `Read` `tool_use` blocks and later `user` rows carrying the matching `tool_result` and `toolUseResult.file` (`content`, `numLines`, `totalLines`). Remove the folder after each test.
- Ledger and events: plain objects shaped like those `tokenHistory.test.js` already uses for stage windows.
- Renderer: stub `window.bridge.getLargeReads` with `vi.fn()` returning resolved or rejected promises; spy on `console.warn`/`console.error` for the failure case.
