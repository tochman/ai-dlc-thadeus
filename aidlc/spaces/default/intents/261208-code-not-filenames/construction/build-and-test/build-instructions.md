# Build Instructions: US-0091

No build change. The fix touches one main-process module (`src/main/pulse.js`) and its test.

- Install: `npm ci` (no new dependency).
- Tests with coverage: `npx vitest run tests/ --coverage` (threshold 80% lines, `vitest.config.mjs`).
- Targeted test: `npx vitest run tests/main/pulse.test.js`.
- Lint and format: `npx eslint src/main/pulse.js tests/main/pulse.test.js`, `npx prettier --check src/main/pulse.js tests/main/pulse.test.js`.
- Packaging (`.dmg`, `.deb`) is unchanged and is proven in the release pull request, not here.
