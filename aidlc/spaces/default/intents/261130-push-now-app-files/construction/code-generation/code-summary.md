# Code Summary: US-0069

- `src/main/ipc.js` `features:pushPlanning`: after `planning.pushNow`, also `await thadeusSyncer.pushNow(projectId)`, which forces one app-file sync cycle (`syncCycle`) whether or not the app is idle.
- `tests/main/ipc.test.js`: `syncCycle` mocked from `thadeusSync.js`; one test (Push now runs Planning Sync once and the app-file sync for the project's root). Red before the fix (0 calls), green after.

Result: `npx vitest run tests/main/ipc.test.js tests/main/thadeusSync.test.js` 157/157 passed; ESLint and Prettier clean.
