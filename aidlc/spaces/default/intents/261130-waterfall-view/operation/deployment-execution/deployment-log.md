# Deployment Log: US-0305 Waterfall View

## Deployment Status

No deployment executed. This is a desktop application shipped via GitHub Releases.

## Release Readiness

- Code: Complete (Waterfall.jsx, IntentDetail.jsx tab, i18n keys)
- Tests: 9/9 passing
- Lint: Clean
- Deployment pipeline: Existing GitHub Actions workflow (release.yml)

## Next Steps for Release

1. Merge PR to `main` (squash-merged, story number in subject)
2. Bump `package.json` version in release PR
3. Tag `v0.3.36` triggers `.github/workflows/release.yml`
4. verify job runs (lint, test, secret scan, E2E)
5. build-mac and build-linux produce artifacts
6. release job publishes to GitHub Release