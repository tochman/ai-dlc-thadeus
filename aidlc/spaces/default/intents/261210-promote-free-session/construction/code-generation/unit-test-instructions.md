# Unit Test Instructions: US-1506

## Setup

vitest 5.1 as it is already set up (`vitest.config.mjs`, projects `main` and `renderer`). Nothing to install.

## Commands (from the workspace root)

Main process and shared modules:

```bash
npx vitest run --project main tests/main/promoteRequest.test.js tests/main/promotions.test.js tests/main/freeShare.test.js tests/main/freeShareCache.test.js tests/main/fileWrite.test.js tests/main/freeSessions.test.js tests/main/ipc.test.js tests/main/i18nKeys.test.js
```

Renderer:

```bash
npx vitest run --project renderer tests/renderer/FreeFlightView.test.jsx
```

During the TDD loop, run only the file being worked on.

## Coverage

The project's 80% line floor (v8, `src/**`) is checked by Build and Test on the full suite. These runs do not judge it. Every new module should be close to fully covered by its own tests.

## Mocking

- Time: `vi.useFakeTimers()` / `vi.setSystemTime()` for the 2-hour window and the week grouping.
- Files: a temporary folder per test (`fs.mkdtempSync` under `os.tmpdir()`), removed afterwards. No real project is touched.
- Renderer: mock `window.api` IPC calls and the terminal context's `type`, as the existing `FreeFlightView.test.jsx` does.

## Test data

Small inline fixtures: turns with `kind`, `start`, `workingMs` and `cost`; intent and feature folder names; sessions with 0, 3 and 25 paths and 0 and 12 commits.
