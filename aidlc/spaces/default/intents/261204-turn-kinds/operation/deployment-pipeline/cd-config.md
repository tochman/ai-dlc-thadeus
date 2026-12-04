# CD configuration: US-1502 Turn kinds

## Existing pipeline, unchanged

GitHub Actions, `.github/workflows/release.yml`. This story changes no workflow file.

- **Story PR into `main`:** the `verify` job only: gitleaks secret scan, `npm ci`, coverage tests, ESLint, Prettier, built-app end-to-end tests.
- **Release PR `release/v0.4.0`:** `verify`, plus `build-mac` (universal `.dmg`) and `build-linux` (`.deb`, glibc check).
- **Tag `v0.4.0`:** `verify` (tag matches `package.json`), both builds, then `release` writes `SHA256SUMS.txt` and publishes the GitHub release with `--generate-notes`.

## What this story adds

A pure module `src/shared/turnKind.js`, the shard byte size on the journal's turn lines in `src/main/journal.js`, and locale keys. No new dependency (`package.json` unchanged), no environment variable, no new build step, no infrastructure.
