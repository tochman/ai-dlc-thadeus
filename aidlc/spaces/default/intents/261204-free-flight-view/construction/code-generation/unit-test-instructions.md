# Unit Test Instructions: US-1503 Free flight view

## Setup

Nothing new. vitest 5.1.0 (`vitest.config.mjs`) with the `main` (node) and `renderer` (jsdom, Swedish locale) projects; Playwright 1.65 in `tests/e2e`.

## Run this story's tests

```bash
npx vitest run --project main tests/main/freeSessions.test.js tests/main/journal.test.js tests/main/agentAdapters.test.js tests/main/git.test.js tests/main/speckitTokens.test.js tests/main/projectFile.test.js tests/main/i18nKeys.test.js
npx vitest run --project renderer tests/renderer/FreeFlightView.test.jsx tests/renderer/FrameworkChoice.test.jsx
```

The existing files pass before the first Red step. `freeSessions.test.js` is added in Step 6, and `FreeFlightView.test.jsx` in Step 15.

The end-to-end test (Step 18) runs with the project's Playwright command on the built app, under `tests/e2e`.

Lint and format on the changed files: `npx eslint <files>` and `npx prettier --check <files>`.

## Expected coverage

- `src/main/freeSessions.js` and `src/renderer/FreeFlightView.jsx`: aim for 90% lines or more.
- The project floor is 80% line coverage over `src/**`. Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`).

## Tests (about 35)

- `freeSessions.test.js` (about 12): reading the files, skipping bad files and lines, titles, FR1.1, no free turns, files, commits with and without pull requests, cost from free turns only, the FR4.2 sum, the default title, and NFR2 timing.
- `journal.test.js`, `agentAdapters.test.js`, `projectFile.test.js` (about 7): `path` kept, an old line still reads, relative and outside paths, `none` saves, and the journal setting with `none`.
- `git.test.js` (3), `speckitTokens.test.js` (1), ipc (about 4).
- `FreeFlightView.test.jsx` (about 7), `FrameworkChoice.test.jsx` (1), the arm block (1), Playwright (1).

## Mocking and test data

- Journal tests use a temp folder, an injected `now` and an `exec` stub for git, as `journal.test.js` already does.
- `listFreeSessions` gets its context (audit turns, pull requests, token readings) as arguments, with `exec` stubbed for `commitsBetween`.
- Renderer tests mock `window.api` (`freeflight:list`, `freeflight:rename`, the activity listener) and the editor context.
- The NFR2 test writes 200 small journal files to a temp folder.
