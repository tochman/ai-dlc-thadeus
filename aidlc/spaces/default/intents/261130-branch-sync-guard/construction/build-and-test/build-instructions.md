# Build Instructions: US-0067

No new build step. `npm ci`, then the targeted tests in `../code-generation/unit-test-instructions.md`. CI runs
`npx vitest run tests/ --coverage`, ESLint and Prettier on the pull request.
