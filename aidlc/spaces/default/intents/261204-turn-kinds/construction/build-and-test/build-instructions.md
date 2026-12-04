# Build Instructions — US-1502 Turn kinds

There is no separate build step for this story: the Electron app is checked by its tests, ESLint and Prettier. Packaging (`.dmg`, `.deb`) belongs to the release workflow, not to this story.

## Prerequisites

- Node and the installed dependencies (`npm ci`).

## Commands

| Step | Command | Expected |
|---|---|---|
| Lint | `npx eslint src/shared/turnKind.js src/main/journal.js tests/main/turnKind.test.js` | exit 0 |
| Format | `npx prettier --check src/shared/turnKind.js src/main/journal.js tests/main/turnKind.test.js src/shared/locales/en.json src/shared/locales/sv.json` | all files clean |
| Full suite | `npx vitest run tests/ --coverage` | exit 0, line coverage ≥ 80% |
