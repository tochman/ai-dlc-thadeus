# Health Check Report: US-1307

There is no service to watch: the app runs on each user's machine. Health is checked by:

- **Before merge:** the `verify` job on #224 (gitleaks, coverage tests, ESLint, Prettier, built-app end-to-end tests).
- **After the release:** the manual smoke test and the updater. A broken release is rolled back by marking it a prerelease (`rollback-runbook.md`).
