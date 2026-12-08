# Unit Test Instructions: US-1509 Free flight overhaul

## Framework

vitest 5 with the existing projects: `main` (node) and `renderer` (jsdom, Swedish locale). Playwright 1.65 drives the built app for the e2e screenshot run. No new configuration.

## Commands (from the workspace root)

Unit tests for this work only:

```bash
npx vitest run tests/main/freeSessions.test.js tests/main/journalBackfill.test.js tests/renderer/FreeFlightView.test.jsx tests/renderer/App.test.jsx tests/main/i18nKeys.test.js
```

During the TDD loop, run only the file being worked on (for example `npx vitest run tests/renderer/FreeFlightView.test.jsx`).

The screenshot run (needs a build first; the window stays hidden):

```bash
npm run build && THADEUS_PERF_HIDDEN=1 npx playwright test tests/e2e/freeFlight.spec.js
```

Lint and format of the touched files:

```bash
npx eslint src/main/freeSessions.js src/main/journalBackfill.js src/renderer/FreeFlightView.jsx src/renderer/ProjectView.jsx src/renderer/App.jsx && npx prettier --check src/main/freeSessions.js src/main/journalBackfill.js src/renderer/FreeFlightView.jsx src/renderer/ProjectView.jsx src/renderer/App.jsx src/renderer/theme.css
```

## Coverage

The 80% line floor applies to the whole project. Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`); these scoped runs do not judge it.

## Mocking

- Main: the existing transcript fixtures under `tests/fixtures/transcripts/` and the token-reading fixtures in `freeSessions.test.js`; add one transcript with prompts and a Read plus an Edit.
- Renderer: mock `window.bridge.freeFlight.{list, rename, onChanged}` and the open-in-editor bridge as the current tests do; build sessions with a small factory in the test file (same-minute pair, rebuilt, with commits and PR).
- Never open a visible window: the e2e run uses `THADEUS_PERF_HIDDEN=1`.

## Test data

Fixture sessions only; no real transcripts or token logs from the person's machine.
