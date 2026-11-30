# Deployment Strategy: US-0305 Waterfall View

## Strategy

No new deployment strategy needed. The app ships as a desktop application (macOS .dmg + Linux .deb) via GitHub Releases.

## Release Process

1. Story merges to `main` via squash-merged PR
2. Release PR bumps `package.json` version
3. Tag `vX.Y.Z` triggers `.github/workflows/release.yml`
4. verify job runs (lint, test, secret scan, E2E)
5. build-mac and build-linux produce artifacts
6. release job publishes to GitHub Release

## Rollback

Fix forward: broken release marked as prerelease (`gh release edit vX.Y.Z --prerelease`), fix ships as next patch version. Tag is not deleted.