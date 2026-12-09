# CD configuration: US-0610 Planning views show every change at once

## Existing pipeline, unchanged

The pipeline is GitHub Actions, in `.github/workflows/release.yml`. This story changes no workflow file.

- **Story PR into `main`:** runs only the `verify` job: gitleaks secret scan, `npm ci`, coverage tests, ESLint, Prettier and the built-app end-to-end tests.
- **Release PR `release/v0.4.5`:** runs `verify`, `build-mac` (universal `.dmg`) and `build-linux` (`.deb`, glibc check).
- **Tag `v0.4.5`:** runs `verify` (the tag must match `package.json`), then both builds, then `release`, which writes `SHA256SUMS.txt` and publishes the GitHub release with `--generate-notes`.

## What this story adds

- A layered planning read model, kept pushed record entries with their PR, live re-reads with a 5-minute background `git fetch`, and one LCARS sync chip per changed row. The code is in `src/main/` and `src/renderer/`, with sv/en strings.
- No new dependency (`package.json` unchanged), no new build step, no infrastructure.
- The background fetch uses the user's own git remote and credentials, as Push now already does.
