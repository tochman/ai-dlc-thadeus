# Health check report: US-0425

A desktop app has no hosted service to probe. Health for this story is:

- **Story PR:** the `verify` job (gitleaks, coverage tests, ESLint, Prettier, built-app e2e) on the PR into `main`.
- **Release:** the `verify`, `build-mac` and `build-linux` jobs on the `release/v0.3.41` PR, then the tag build.
- **In use:** the manual smoke test in `smoke-test-results.md`. Rollback signals and steps are in `../deployment-pipeline/rollback-runbook.md`.

No data, settings or files change with this story, so there is nothing to migrate or watch beyond the Astrometrics view.
