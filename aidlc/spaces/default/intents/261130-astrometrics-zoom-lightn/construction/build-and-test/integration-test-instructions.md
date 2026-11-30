# Integration Test Instructions

## Sources
- `inception/requirements-analysis/requirements.md`

- No new integration seam: the change is renderer-only and reads the same pulse data.
- The built-app Playwright tests in CI (`tests/e2e`) still open the app and its views.
