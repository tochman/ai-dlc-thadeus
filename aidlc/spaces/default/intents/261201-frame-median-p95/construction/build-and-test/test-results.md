# Test results (US-0057)

| Check | Command | Result |
|---|---|---|
| Unit tests | `npx vitest run --project main tests/main/frameStats.test.js` | 4/4 pass |
| ESLint | `npx eslint tests/e2e/frameStats.js tests/e2e/motion.spec.js tests/main/frameStats.test.js` | clean |
| Prettier | `npx prettier --check` on the same files and `docs/releases/0.3.38.md` | clean |
| Build | `npm run build` | ok |
| Built-app check | `npx playwright test tests/e2e/motion.spec.js` | 3/3 pass |

Built-app frame times (p95 per run, then the median the check compares with 20 ms):
- CPU 1x: 17.6, 17.6, 17.6 ms, median 17.6 ms.
- CPU 6x: 18.7, 18.7, 18.1 ms, median 18.7 ms.

Why the change is needed: the re-run of the v0.3.37 tag's `build-mac` on 2026-12-01 failed on the old single-run check at CPU 6x with p95 22.8 ms (max 249.4 ms, one long frame), while CPU 1x gave 18.6 ms.

The full suite and coverage run in CI on the pull request. No other story is in progress on another branch, so no merge with `main` is needed before approval.
