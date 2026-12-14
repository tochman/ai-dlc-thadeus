# Build Instructions: US-0096

- **Install:** `npm ci` (Node as in `package.json` engines). No new dependency.
- **Environment:** none beyond the repo; tests use temp folders.
- **Build check:** `npx eslint .` and `npx prettier --check .` (both run in CI `verify`).
- **Tests:** `npx vitest run tests/ --coverage` (full suite, 80% line floor in `vitest.config.mjs`).
- **Packaging:** not changed by this fix; `build-mac` / `build-linux` run on the `release/v0.4.8` pull request.
- **Troubleshooting:** a stale free-share index (entries without `parts`) is dropped and the journal read whole once; no manual step.
