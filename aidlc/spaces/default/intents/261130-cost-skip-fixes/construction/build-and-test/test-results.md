# Test Results (2026-11-30)

| Check | Command | Result |
|---|---|---|
| Targeted tests | `npx vitest run` on Waterfall, PlanDesigner, Timeline, IntentDetail, fixRequest, featureDocsStatus, i18nKeys | 7 files, 85 tests passed |
| ESLint | `npx eslint` on the changed source and test files | clean |
| Prettier | `npx prettier --check` on the changed files | clean |

The full suite with coverage (`npx vitest run tests/ --coverage`, 80% floor) runs in CI on the pull request; it is not run locally for a fix this size.
