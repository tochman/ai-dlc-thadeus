# Unit Test Instructions: US-0059 and US-0060

## Scoped run (while building)

```bash
npx vitest run --project main tests/main/features.test.js tests/main/intents.test.js tests/main/projectService.test.js
npx vitest run --project scripts tests/main/planningSync.test.js
```

## With coverage (before Build and Test)

```bash
npx vitest run --project main tests/main/features.test.js tests/main/intents.test.js tests/main/projectService.test.js --coverage
npx vitest run --project scripts tests/main/planningSync.test.js --coverage
```

Line coverage stays at or above 80% (floor set in `vitest.config.mjs`, checked in CI on the full suite).

## Lint and format

```bash
npx eslint src/main/planningSync.js src/main/features.js src/main/parsers/intents.js src/main/projectService.js tests/main/planningSync.test.js tests/main/features.test.js tests/main/intents.test.js
npx prettier --check src/main/planningSync.js src/main/features.js src/main/parsers/intents.js src/main/projectService.js tests/main/planningSync.test.js tests/main/features.test.js tests/main/intents.test.js
```

## Tests added

| Test | File | Requirement |
|---|---|---|
| a disk-only folder without `aidlc-state.md` is left out | `intents.test.js` | FR3.1 |
| a disk-only folder with `aidlc-state.md` keeps the "missing" tag | `intents.test.js` | FR3.2 |
| two waiting picks of one story name it once | `planningSync.test.js` | FR2.1 |
| a pick on a story branch shows in the release list at once | `planningSync.test.js` / `features.test.js` | FR1.1 |
| take-out, plan create and plan remove show at once | `planningSync.test.js` | FR1.2 |
| two picks in the window both show | `planningSync.test.js` | FR1.1 |
| the preview is dropped once the ref's file changes | `planningSync.test.js` | FR1.1, NFR3 |
| the story branch's working tree is untouched | `planningSync.test.js` | FR1.3 |
