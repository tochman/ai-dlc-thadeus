# CD configuration: US-0428 Astrometrics profiling

## Existing pipeline, unchanged

GitHub Actions, `.github/workflows/release.yml`. This story changes no workflow file.

- **Story PR into `main`:** the `verify` job only: gitleaks secret scan, `npm ci`, coverage tests, ESLint, Prettier, built-app end-to-end tests.
- **Release PR `release/v0.4.4`:** `verify`, plus `build-mac` (universal `.dmg`) and `build-linux` (`.deb`, glibc check).
- **Tag `v0.4.4`:** `verify` (tag matches `package.json`), both builds, then `release` writes `SHA256SUMS.txt` and publishes the GitHub release with `--generate-notes`.

## What this story adds

Drawing, list and main-process performance fixes in `src/`, a dev-only trace switch (`THADEUS_TRACE=1`, `src/main/profileTrace.js`) whose output folder `.traces/` is git-ignored, and a new perf scenario in `scripts/perf.mjs`. No new dependency (`package.json` unchanged), no new build step, no infrastructure. The trace switch is off unless the variable is set, so packaged builds never record.
