# CD Configuration: US-0309 Intent Spans (finish)

## Existing pipeline, unchanged

GitHub Actions, `.github/workflows/release.yml`:

- **Story PR into `main`**: the `verify` job only (gitleaks, coverage tests, ESLint, Prettier, built-app E2E). It blocks the merge on failure.
- **`release/vX.Y.Z` PR**: `verify` plus `build-mac` and `build-linux`.
- **Tag `vX.Y.Z`**: `verify`, both builds, then `release` publishes the `.dmg`, `.deb` and `SHA256SUMS.txt`.

## This story

US-0309 changes one main-process parser (`src/main/parsers/spans.js`) and its tests. It adds no config, environment variable, dependency or workflow change. It ships in v0.3.37 through the normal release.
