# Unit Test Instructions — Astrometrics ring fix

## Test framework setup and configuration

- Runner: vitest 5.1.0, `main` project (node), `tests/main/**`
- Configuration file: `vitest.config.mjs` (already present)
- No new dependencies needed; existing chokidar v4 already supports `usePolling`

## How to run this unit's tests

Run the watcher tests with the exact unit-scoped command:

```
npx vitest run tests/main/watcher.test.js tests/main/pulseObserver.test.js
```

## Expected coverage targets

Project floor: 80% line coverage over `src/**`, checked in CI on the full suite. A Unit-scoped run does not judge the floor; Build and Test checks it on the full assembled suite.

## Mocking/stubbing guidance

- `chokidar.watch` is real; tests create a temp git repo and write files to observe events
- `gitIgnored` and `gitIgnores` run real `git` commands against the temp repo
- `PULSE_KINDS` maps chokidar events `add`/`change`/`unlink` to `write`/`delete`

## Test data management

- Each test creates its own temp directory under `tests/.tmp/`
- Tests clean up after themselves in `afterEach`

## Traceability

- FR1: file watcher reports changes outside agent turns → `watchProjectFiles` keeps watching while project is open (`setActive` passes root, not null)
- FR2: Linux polling → `watchProjectFiles` accepts `{ usePolling }`; `ipc.js` passes `usePolling: process.platform === 'linux'`
