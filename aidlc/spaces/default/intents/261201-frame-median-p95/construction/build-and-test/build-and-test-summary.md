# Build and Test summary (US-0057)

- The US-0050 (b) frame check measures three runs per CPU rate, logs each run's p95 and compares the median with 20 ms (limit unchanged).
- AC1 and AC3 are covered by `tests/main/frameStats.test.js` (one slow run passes, two slow runs fail) and by the check itself; AC2 by the unchanged `toBeLessThanOrEqual(20)`.
- Targeted tests, ESLint, Prettier, the build and the built-app check are green (`test-results.md`). The full suite runs in CI on the pull request.
