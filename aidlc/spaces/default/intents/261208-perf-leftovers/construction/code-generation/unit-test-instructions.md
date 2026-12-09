# Unit Test Instructions: US-0430

**Framework:** vitest 5 (`vitest.config.mjs`), with the projects `main` (node) and `renderer` (jsdom, Swedish locale). Playwright 1.65 drives the built app for the hidden Bridge screenshots.

## Run this story's tests (from the workspace root)

```
npx vitest run tests/renderer/pulseScene.test.jsx tests/main/theme.test.js tests/main/savings.test.js tests/main/opencodeDb.test.js tests/main/ipc.test.js tests/main/watcher.test.js tests/main/freeSessions.test.js tests/main/platforms.test.js tests/renderer/FreeFlightView.test.jsx tests/main/perfLib.test.js
```

If `tests/main/opencodeDb.test.js` does not exist yet, Step 8 creates it. Leave it out of the command until then.

During the TDD loop, run only the file being worked on.

Hidden screenshots (FR2.2), after `npm run build`:

```
THADEUS_PERF_HIDDEN=1 npx playwright test tests/e2e/bridgeLook.spec.js
```

## Expected coverage

The project floor is 80% line coverage (v8) over `src/**`. Build and Test checks it on the full suite. A scoped run that fails only on that threshold, with every test passing, is not a failed test. New code paths (caches, `watchRecursive`, scenarios) are covered by their own tests: a hit, a miss, invalidation, and an error that keeps the last good value.

## Mocking

- The 60 s merged-PR cache: `vi.useFakeTimers()` and `vi.setSystemTime`; stub the platform call and count its calls.
- The file caches (savings, opencode): a temp directory with real files. Change mtime with `fs.utimesSync` to force a miss.
- Watchers: stub `fs.watch` and `chokidar.watch`, and set `process.platform` with `vi.stubGlobal` or the module's platform seam. Drive add, change and unlink through the stub's emitter.
- Canvas (Astrometrics): the existing fake 2D context in `pulseScene.test.jsx`. Spy on `createRadialGradient`, `drawImage` and array allocations through counting helpers.
- `git log`: stub `git.js` and count its calls per session.

## Test data

Build fixtures from the real shapes: journal summaries as `freeSessions.js` writes them, PR lists as `platforms/index.js` returns them (`number`, `title`, `branch`, `url`), and Astrometrics layouts from the existing scene fixtures. An error-path fixture starts from a valid value and changes one field.
