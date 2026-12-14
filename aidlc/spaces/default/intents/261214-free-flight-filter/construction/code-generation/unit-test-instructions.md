# Unit test instructions: US-1510 Keep incidental activity out of Free flight

Minimal strategy, TDD ordering (team posture): one requirement-driven test per rule, a happy-path floor per component, the existing suite green.

## Runner check (Step 1, NFR4)

`vitest.config.mjs` projects `main` (node, `tests/main/**/*.test.js`), `scripts` (the timed files) and `renderer` (jsdom). No configuration change. The unit-scoped command run once before the first Red:

```
npx vitest run tests/main/freeQualification.test.js
→ RUN v5.1.0 — No test files found, exiting with code 1 (the file is written in Step 2)
```

## Unit-scoped command (Red/Green loop)

```
npx vitest run tests/main/freeQualification.test.js
```

While touching the reader, add its file to the same command:

```
npx vitest run tests/main/freeQualification.test.js tests/main/freeSessions.test.js
```

While touching the share case:

```
npx vitest run tests/main/freeShare.test.js tests/main/freeShareCache.test.js
```

## Full suite before the stage completes

```
npx vitest run tests/ --coverage
npx eslint .
npx prettier --check .
```

## Test files this stage creates or extends

- `tests/main/freeQualification.test.js` — new; the pure predicate, one case per rule in FR2.1–FR2.5 and FR1.1–FR1.2.
- `tests/main/freeSessions.test.js` — extended; FR1.3, FR3.1, FR3.3 at the existing exclusion boundary.
- `tests/main/freeShare.test.js` or `tests/main/freeShareCache.test.js` — one added case pinning FR5.1.

## What the tests must not do

- No test may read prompt text, tool input or message text, or write a journal (NFR2).
- No test may assert a threshold, a tool count or a setting, because the rule has none (FR2.5).
