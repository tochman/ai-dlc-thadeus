# Unit Test Instructions — US-1504

## Framework

vitest 5.1.0, configured in `vitest.config.mjs` (projects `main`, node, and `renderer`, jsdom in the Swedish locale). There is nothing new to set up.

## Commands (story tests only)

Run from the workspace root.

During the TDD loop, run only the file you are working on:

```
npx vitest run tests/main/journalBackfill.test.js
```

All of this story's tests:

```
npx vitest run tests/main/journalBackfill.test.js tests/main/freeSessions.test.js tests/renderer/FreeFlightView.test.jsx tests/main/i18nKeys.test.js
```

Lint and format check, changed files only:

```
npx eslint src/main/journalBackfill.js src/main/freeSessions.js src/main/ipc.js src/renderer/FreeFlightView.jsx && npx prettier --check src/main/journalBackfill.js src/main/freeSessions.js src/main/ipc.js src/renderer/FreeFlightView.jsx
```

If the existing free-session or view tests live in different files, use those exact paths. Never use a bare `npm test`.

## Expected coverage

- 5–8 tests per component (backfill folder and boundary, transcript mapping, skip and refresh, safe replace, scan and watch, list, view, opencode).
- Project floor: 80% line coverage. Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`), not on the story run. The new module should reach at least 80% on its own.

## Mocking and stubbing

- The file system: real temp folders (`fs.mkdtemp` under the OS temp folder, created inside the test), so the symlink and boundary tests are real.
- The watcher: inject a fake `watch` that returns `{close}` and lets the test fire changes.
- Time: `vi.useFakeTimers()` for the deferred first pass and the cap line's `atMs`.
- opencode: inject a fake reader shaped like `opencodeDb.js`'s rows. Never open the real `opencode.db` in tests (the spike does that by hand).

## Test data

- Transcript fixtures under `tests/fixtures/transcripts/claude/` (Step 3). They hold made-up prompt and message text, so the privacy assertions have something to look for.
- No real transcripts and no real home folder: `projectsDir` always points at a temp folder.
