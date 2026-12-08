# Test results (US-0072)

| Check | Command | Result |
|---|---|---|
| Unit tests | `npx vitest run --project main tests/main/frameStats.test.js` | 7 passed |
| ESLint | `npx eslint tests/e2e/frameStats.js tests/e2e/motion.spec.js tests/main/frameStats.test.js` | clean |
| Prettier | `npx prettier --check` on the changed files and feature docs | clean |
| Build | `npm run build` | ok |
| Built-app check | `npx playwright test tests/e2e/motion.spec.js` | 3 passed; CPU 1× median p95 17.7 ms, CPU 6× 18.4 ms (enforced locally) |

Notes: the CI Mac path (reported, not enforced) is covered by the AC1 unit test and is seen in build-mac on the pull request.

The full suite and coverage run in CI on the pull request. No other story is in progress on another branch, so no merge with `main` is needed before approval.
