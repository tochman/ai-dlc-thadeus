# Integration Test Instructions — Astrometrics ring fix (US-0077)

## Key boundaries

- `project:open` handler (`src/main/ipc.js`) → `pulseHub.setActive` → `watchProjectFiles` (real chokidar on a temp git repo).
- Hook activity rows → `wirePulse` (`src/main/pulse.js`) → hub keeps the root while agents are idle.

## Setup and run

- Runner: vitest, `main` project (node). No extra setup; tests make temp repos under `tests/.tmp/`.
- `npx vitest run tests/main/ipc.test.js tests/main/pulse.test.js tests/main/pulseObserver.test.js tests/main/watcher.test.js`

## Coverage

- Project floor 80% line coverage over `src/**`, proven by the full-suite coverage run, not this targeted run.

## Hand check (not automated)

- On a Linux `.deb` install: open a project, change a file from a terminal with no agent running, and see the file mark, a lightning bolt and (with an agent active) its word in the Astrometrics ring. Repeat on macOS for NFR1.
