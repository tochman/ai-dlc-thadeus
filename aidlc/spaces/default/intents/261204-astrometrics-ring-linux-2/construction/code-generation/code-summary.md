# Code Summary — Astrometrics ring silent on Linux, missing lightning and agents

## Files changed

- `src/main/watcher.js`: `watchProjectFiles(root, onChange, onError, { usePolling = false })`; polling checks every 1 s (FR2, NFR2). Off by default, so macOS keeps FSEvents (NFR1).
- `src/main/pulse.js`: `wirePulse` keeps the observer on the open project's root, idle agents or not (FR1, FR5). The unused `WORKING` set is removed.
- `src/main/ipc.js`: `project:open` starts the Pulse observer at once (FR1, FR5); the hub passes `usePolling: process.platform === 'linux'` (FR2, NFR1).

## Key decisions

- The cause was twofold: the observer stopped between agent turns (`wirePulse` passed `null` when no agent was working), and Linux `fs.watch` missed events. Both are fixed; FR3 (lightning) and FR4 (agent words) have no code of their own and return once touches reach the store again.
- Polling is turned on per platform at the call site, not inside the watcher, so the watcher stays platform-neutral and testable.

## Tests

- `tests/main/pulseObserver.test.js`: 3 new (polling reports writes and deletes at 1 s; no polling by default; ignored files still skipped while polling).
- `tests/main/pulse.test.js`: 2 updated (observer keeps running when agents go idle or wait).
- `tests/main/ipc.test.js`: 1 new (opening a project starts the watcher, polling only on Linux; closing closes it).
- Red then Green recorded per step: runner check 202 passed on the unchanged tree; final targeted run 206 passed. ESLint and Prettier clean on touched files.

## Not executed in this stage

- Full suite with coverage (`npx vitest run tests/ --coverage`): left to Build and Test and CI, per the targeted-test brief.
- A real Linux run of the packaged `.deb`: needs a Linux machine; a hand check for the person.

## Deviations from the plan

- `src/main/pulse.js` was also changed: the code that stopped the observer between turns lives in `wirePulse`, not `ipc.js`.
- `tests/main/pulse.test.js` and `tests/main/ipc.test.js` were touched beyond the two named test files.
