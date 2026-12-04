# Code Summary: US-1503 Free flight view

Built test first, layer by layer, on `feat/US-1503`. Nothing committed.

## What was built

- **Journal paths (FR2):** `src/main/journal.js` and `src/main/agentAdapters.js` record a project-relative `path` for file-editing tools. Paths outside the project are dropped (NFR1).
- **Commits (FR3):** `src/main/git.js` gains `commitsBetween(from, to)`, built on `git log`. It returns no commits when `HEAD` did not change.
- **Free token log (FR4):** `src/main/speckitTokens.js` and `src/main/tokenReadings.js` write the tokens of a free turn to `.thadeus/tokens/free-<harness>-<sessionId>.json`. The writer is the Spec Kit one, reused.
- **Sessions (FR1, FR3.1, FR4, FR5):** the new `src/main/freeSessions.js` reads the journals, runs `classifyTurns`, matches pull requests with `matchPull`, costs the free turns only and reads titles from `.thadeus/sessions.json`. Unreadable files and lines are skipped (FR1.3).
- **Bridge (FR1, FR5):** `freeFlight.list` and `freeFlight.rename` in `src/main/ipc.js` and `src/preload/index.js`. The project total in `src/main/projectService.js` counts free sessions too (FR4.2).
- **Neither (FR7):** `framework: "none"` in `src/main/projectFile.js` and `src/main/frameworkChoice.js`. There is a third option in `src/renderer/FrameworkChoice.jsx`. `src/shared/frameworkViews.js` gives `none` the shared shell and Free flight. The journal setting saves under `none` (FR7.2).
- **View (FR1, FR2.2, FR3.1, FR5, FR6, FR8):** the new `src/renderer/FreeFlightView.jsx` is an LCARS block on the arm in every project (`src/renderer/ProjectView.jsx`, `src/renderer/App.jsx`). It reloads at most once a second on the activity push. Every text is in `sv.json` and `en.json`.

## Tests

| Command | Result |
|---|---|
| `npx vitest run --project main` (9 targeted files) | 313/313 passed |
| `npx vitest run --project scripts tests/main/git.test.js` | 19/19 passed |
| `npx vitest run --project renderer` (FreeFlightView, FrameworkChoice, AppShell, ProjectView) | 88/88 passed |
| `npx playwright test tests/e2e/freeFlight.spec.js` (after `npx electron-vite build`) | 1/1 passed |

ESLint and Prettier are clean on every changed file.

## Shortcuts (`ponytail:`)

- The view reloads the whole list, at most once a second, while a session writes. A per-session reload would be needed if the list grows large.
