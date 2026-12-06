# Build Instructions — US-0426

No new dependencies (NFR1). Node version from `.nvmrc`.

1. Install: `npm ci` (only if `node_modules` is missing or out of date).
2. Lint and format: `npx eslint src tests` and `npx prettier --check src tests`.
3. Tests with coverage: `npx vitest run tests/ --coverage`. The 80% line floor is set in `vitest.config.mjs`.
4. Run the app: `npm run dev`, then open Astrometrics. The packaged `.dmg` is built by `build-mac` on the release pull request.

Troubleshooting: if the timed `scripts` project tests are flaky they retry twice. A jsdom canvas error means a test is missing the canvas mock used in `tests/renderer/pulseScene.test.jsx`.
