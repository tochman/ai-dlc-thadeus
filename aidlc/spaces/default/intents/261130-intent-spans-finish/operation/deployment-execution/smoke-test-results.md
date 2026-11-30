# Smoke Test Results: US-0309

## Sources
- `construction/build-and-test/test-results.md` (build-test-results)

| Check | Result |
|---|---|
| `npx vitest run tests/main/spans.test.js tests/main/workingAgents.test.js` on `main` after the merge | Run after the merge (see below) |
| CI `verify` on PR #193 (tests with coverage, ESLint, Prettier, built-app e2e) | Runs on the PR |

The built-app smoke test (install, update offered, About shows the version) belongs to the v0.3.37 release.
