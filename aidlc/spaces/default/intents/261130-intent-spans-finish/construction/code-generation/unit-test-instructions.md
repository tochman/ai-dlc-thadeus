# Unit Test Instructions

Runner: vitest 5.1.0, project `main` (node), set up in `vitest.config.mjs`. Nothing to install.

Run the scoped tests from the project root (runnable before the first Red step):

```
npx vitest run tests/main/spans.test.js tests/main/workingAgents.test.js tests/renderer/Waterfall.test.jsx
```

Coverage of `spans.js` (target at least 90% lines, NFR4), as its own command:

```
npx vitest run tests/main/spans.test.js --coverage --coverage.include=src/main/parsers/spans.js
```

A non-zero exit from the project-wide 80% threshold on this narrow run, with every test passing, is not a failed test. The 80% floor is checked by Build and Test on the full suite and in CI.

Lint and format:

```
npx eslint src/main/parsers/spans.js tests/main/spans.test.js
npx prettier --check src/main/parsers/spans.js tests/main/spans.test.js
```

Expected: about 20 new tests (fixture cases, `timeShare`, `stateAt`, robustness, one performance test under 50 ms); the existing tests stay green.
