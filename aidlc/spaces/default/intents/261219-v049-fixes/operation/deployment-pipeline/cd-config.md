# CD configuration: v0.4.9 fixes (US-0098, US-0099, US-0100)

## Existing pipeline, unchanged

The pipeline is GitHub Actions, in `.github/workflows/release.yml`. These stories change no workflow file.

- **Story PR into `main`:** runs only the `verify` job: gitleaks secret scan, `npm ci`, coverage tests, ESLint, Prettier and the built-app end-to-end tests.
- **Release PR `release/v0.4.9`:** runs `verify`, `build-mac` (universal `.dmg`) and `build-linux` (`.deb`, glibc check).
- **Tag `v0.4.9`:** runs `verify` (the tag must match `package.json`), then both builds, then `release`, which writes `SHA256SUMS.txt` and publishes the GitHub release with `--generate-notes`.

## What these stories add

- US-0098: the free-session membership rule and index v4. US-0099: Free flight list and detail in the intent view's shape. US-0100: Astrometrics in one layout, with free sessions in the ring and the shared LCARS frame's hairline and elbow leg fixed in every view. Code in `src/main/`, `src/shared/`, `src/renderer/`, with sv/en strings.
- One `package.json` line: the `test:visual` script, which runs the local screenshot suite (`playwright.visual.config.mjs`). CI never runs it. No new dependency, no new build step, no infrastructure.
