# Integration Test Instructions: US-0216

The key boundary is the main process handing the list to the view.

- **IPC boundary:** `npx vitest run tests/main/ipc.test.js -t "largeReads"`: the `tokens:largeReads` handler resolves the intent from the intent list (never a typed path), passes ledger, events and `live` to the reader, and returns `{ state: 'none', rows: [] }` on an unknown intent or an error.
- **Reader against real-shaped transcripts:** `npx vitest run tests/main/largeReads.test.js`: fixture JSONL in a temp `projectsDir`, with `Read` tool calls and their results, as Claude Code writes them.
- **View against the bridge:** `npx vitest run tests/renderer/TokenDetail.test.jsx`: `window.bridge.getLargeReads` stubbed; runs in jsdom.
- **Manual check (optional, before the release `.dmg` check):** open a finished intent's token view in the dev app, open "Large reads", page through it, hover a file name.

Coverage target: the project's 80% line floor on the full suite.
