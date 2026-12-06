# Unit Test Instructions: US-1508

- **Runner:** vitest, project `main` (node). Already set up in `vitest.config.mjs`; nothing to install.
- **Run this work's tests** (from the workspace root):

```bash
npx vitest run tests/main/turnKind.test.js tests/main/auditTurns.test.js tests/main/freeSessions.test.js tests/main/i18nKeys.test.js
```

- **Scope:** about 14 new tests: `session` rule cases and the rule order (turnKind), audit reading, caching and errors (auditTurns), list and turn end with audit turns and the session rule (freeSessions).
- **Coverage:** the project floor is 80% lines over `src/**`; Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`).
- **Mocks:** `auditTurns` takes an injected `readFile` so the cache test counts reads; audit fixtures are written to a temp folder (`fs.mkdtemp` under the OS temp dir, as the existing main tests do). `classifyTurns` is pure and needs no mocks.
- **Test data:** journal lines built with the helpers already in `turnKind.test.js` and `freeSessions.test.js`; audit shards as `## Human Turn` blocks with `**Timestamp**`, `**Event**: HUMAN_TURN` and `**Session**`.
