# Test Results: US-1509 Free flight overhaul

Run on 2026-12-08 on branch `feat/US-1509`. `origin/main` gained only `.thadeus` sync commits since the branch was made, so no merge was needed before this run.

| Check | Command | Result |
|---|---|---|
| Story's unit tests (Code Generation's scoped command, with `platforms.test.js` and `ProjectView.test.jsx`) | `npx vitest run tests/main/freeSessions.test.js tests/main/journalBackfill.test.js tests/renderer/FreeFlightView.test.jsx tests/renderer/AppShell.test.jsx tests/main/i18nKeys.test.js tests/main/platforms.test.js tests/renderer/ProjectView.test.jsx` | 7 files, 189 passed, exit 0 |
| Full suite with coverage | `npx vitest run tests/ --coverage` | 259 files, 4228 passed, 1 skipped, 0 failed, exit 0; lines 95.68%, statements 93.83%, branches 87.14%, functions 91.76% |
| ESLint | `npx eslint .` | no findings, exit 0 |
| Prettier | `npx prettier --check .` | all files formatted, exit 0 |
| Build | `npm run build` | success (universal `.dmg` built) |
| End-to-end, hidden window | `THADEUS_PERF_HIDDEN=1 npx playwright test tests/e2e/freeFlight.spec.js` | 3 passed, exit 0 (Chromium inside the built Electron app) |

The plan named `tests/renderer/App.test.jsx`, which does not exist; the arm test lives in `tests/renderer/AppShell.test.jsx` and ran above.

Where the checks ran: the renderer tests run in jsdom (a DOM emulator). The layout requirements (scrolling inside the view, rows at full width, the frame joins) were also checked in the real Chromium engine of the built Electron app by the end-to-end run and the approved retina screenshots in `construction/code-generation/design/`.

No failures, so no loop-back.
