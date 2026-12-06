# Integration Test Instructions: US-1508

The key boundary is audit files on disk → `createAuditTurns` → `turnContext` → `classifyTurns` / `lastTurnFree`. All of it runs in Node (vitest project `main`), with no browser.

- **Audit read boundary:** `tests/main/auditTurns.test.js` writes real audit shards to a temp folder (`fs.mkdtemp`). It checks parsing, the size/mtime cache (counted `readFile` calls), vanished files and an unreadable file (`[]` plus a warning).
- **List and turn end together:** `tests/main/freeSessions.test.js` feeds audit turns and journal lines through `lastTurnFree` and the list path. Both reach the same verdict under the `audit` and `session` rules.
- **IPC wiring:** `tests/main/ipc.test.js` covers `turnContext`, including `auditTurns: []` when reading fails.
- **Run:**

```bash
npx vitest run tests/main/auditTurns.test.js tests/main/freeSessions.test.js tests/main/ipc.test.js
```

- **Coverage:** the project floor is 80% lines over `src/**`, checked on the full suite.
- **Test data:** temp-folder shards with `## Human Turn` blocks (`**Timestamp**`, `**Event**: HUMAN_TURN`, `**Session**`). They are removed after each test.
