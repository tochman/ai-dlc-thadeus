# Integration Test Instructions — US-1504

The key boundaries are already covered by automated tests that use real temp folders:

- The file system and the project boundary (NFR1): `tests/main/journalBackfill.test.js`. A decoy transcript in another project's folder is never opened, and a symlink is refused.
- The watcher to the rebuild to the list refresh (FR2.2): the same file, with a fake watcher firing a grown transcript.
- The main process to the renderer: `tests/main/ipc.test.js` (`freeflight:list` returns `sources`; the backfill is stubbed) and `tests/renderer/FreeFlightView.test.jsx` (the badge, the error line, the not-available line).

Run them together:

```
npx vitest run tests/main/journalBackfill.test.js tests/main/ipc.test.js tests/main/freeSessions.test.js tests/renderer/FreeFlightView.test.jsx
```

Manual check against real data (optional): with opencode sessions on the machine, open the project and confirm they appear as rebuilt. A session with subagents is still unchecked on real data.
