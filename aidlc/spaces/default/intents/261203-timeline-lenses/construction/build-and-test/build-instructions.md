# Build Instructions: Timeline lenses (US-0307)

- Prerequisites: Node and `npm ci`; no new dependency (NFR2).
- Build the bundles: `npx electron-vite build` (exit 0, built in 3.7 s). The packaged `.dmg` (`npm run build`) is made in the release workflow, not here.
- Lint and format: `npx eslint .` (exit 0) and `npx prettier --check .` (exit 0, after one format fix in `tests/main/eventGroups.test.js`).
