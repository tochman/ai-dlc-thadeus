# CD configuration: US-0307 Timeline lenses

## Existing pipeline, unchanged

GitHub Actions, `.github/workflows/release.yml`. This story changes no workflow file.

- **Story PR into `main`:** the `verify` job only: gitleaks secret scan, `npm ci`, coverage tests, ESLint, Prettier, built-app end-to-end tests.
- **Release PR `release/v0.3.39`:** `verify`, plus `build-mac` (universal `.dmg`) and `build-linux` (`.deb`, glibc check).
- **Tag `v0.3.39`:** `verify` (tag matches `package.json`), both builds, then `release` writes `SHA256SUMS.txt` and publishes the GitHub release with `--generate-notes`.

## What this story adds

A pure module `src/shared/eventGroups.js`, renderer code (`Timeline.jsx`, `theme.css`, locale keys) and one whitelisted setting `timelineLens` in `src/main/settings.js`. No new dependency (`package.json` unchanged), no environment variable, no new build step, no infrastructure.
