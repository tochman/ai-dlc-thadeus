# Test Results: US-0067

Run on `fix/US-0067`, 2026-11-30.

| Command | Result |
|---|---|
| `npx vitest run tests/main/planningSync.test.js -t "US-0067"` before the guard | 1 failed (epic stripped on `docs/x`) |
| `npx vitest run tests/main/planningSync.test.js` after the guard | 50 passed |
| `npx vitest run tests/main/archiveCommit.test.js tests/main/fileWrite.test.js tests/main/ipc.test.js` | 172 passed |
| `npx eslint src/main/planningSync.js tests/main/planningSync.test.js` | clean |
| `npx prettier --check` on the same files | clean |

Targeted run only; the full suite with coverage runs in CI on the pull request.
