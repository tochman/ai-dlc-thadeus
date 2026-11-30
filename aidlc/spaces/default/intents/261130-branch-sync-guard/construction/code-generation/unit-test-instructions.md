# Unit Test Instructions: US-0067

Run only the planning sync tests:

```
npx vitest run tests/main/planningSync.test.js
```

1. Before the guard: the new "US-0067 AC1" test fails (the epic change is recorded and stripped on `docs/x`).
2. After the guard: the whole file passes, including the existing FR3 story-branch test.
3. Then ESLint and Prettier on the two changed files.
