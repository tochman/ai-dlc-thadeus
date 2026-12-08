# Unit Test Instructions: US-1502 Turn kinds

## Setup

Nothing new. vitest 5.1.0 is set up in `vitest.config.mjs`; both test files live in the `main` project (node environment).

## Run this story's tests

```bash
npx vitest run --project main tests/main/turnKind.test.js tests/main/journal.test.js tests/main/i18nKeys.test.js
```

This command works before the first Red step (`journal.test.js` and `i18nKeys.test.js` exist and pass; `turnKind.test.js` is added in Step 7).

Lint and format for the changed files:

```bash
npx eslint src/shared/turnKind.js src/main/journal.js src/main/ipc.js tests/main/turnKind.test.js tests/main/journal.test.js
npx prettier --check src/shared/turnKind.js src/main/journal.js src/main/ipc.js tests/main/turnKind.test.js tests/main/journal.test.js src/shared/locales/sv.json src/shared/locales/en.json
```

## Expected coverage

- `src/shared/turnKind.js`: every rule branch covered by its own test; aim for 100% lines.
- The project floor is 80% line coverage over `src/**`. Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`), not on this command.

## Tests (about 12)

- `turnKind.test.js` (about 9): FR2.1, FR2.2, FR3 (match and two non-matches), FR4 (growth and no growth), FR5 (carry and no carry), FR1.1 order, FR1.2 same output and input unchanged, empty input, NFR2 timing.
- `journal.test.js` (3 new): shard sizes on both edges; null or throwing `shardSize` leaves no field and still writes; no `shard` between edges.

## Mocking and test data

- `classifyTurns` needs no mocks: build journal lines and `context` objects inline in each test. A small `turn(n, { command, atMs, shard, waiting })` helper in the test file keeps them short.
- Journal tests use the existing pattern in `journal.test.js` (a temp folder, injected `now`, `exec` stub for git). `shardSize` is passed as a stub function that returns queued values.
- The NFR2 test makes its 5 MB of lines in memory; it writes no files.
