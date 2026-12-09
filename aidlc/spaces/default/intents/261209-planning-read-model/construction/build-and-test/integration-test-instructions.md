# Integration Test Instructions: US-0610

## Key boundaries

- **Record ↔ git:** `tests/main/planningSync.test.js` (vitest `scripts` project) uses real temporary repositories with a bare `origin`. It covers push marking entries `pushed`, `dropHeld` dropping release actions only as a group, the record layer surviving a module reload, and the US-0059 cases.
- **Main ↔ renderer (IPC):** `tests/main/ipc.test.js` covers the debounced `features:changed` on record and ref changes, the 5-minute fetch, offline, and `fetchedAt`.
- **Built app (real Electron/Chromium):** `tests/e2e/planning.spec.js`, at FR9.1 on main and FR9.2 on a story branch. It drives create, assign, move and remove, then the waiting list and Push now, and checks the commit on `origin/main`.

## Commands

```bash
npx vitest run tests/main/planningSync.test.js tests/main/ipc.test.js
npx electron-vite build
npx playwright test tests/e2e/planning.spec.js
```

## Data

Every test makes its own temporary repository and `userData` folder. No shared state.
