# Integration test instructions: US-1503 Free flight

1. Full suite with coverage: `npx vitest run tests/ --coverage` (main, scripts, renderer projects; 80% line floor in `vitest.config.mjs`).
2. Built-app end-to-end: `npx electron-vite build && npx playwright test tests/e2e/`. `tests/e2e/freeFlight.spec.js` opens `tests/fixtures/plain-folder`, picks Neither and sees the Free flight view through Electron and Chromium.
3. Lint and format: `npx eslint src tests` and `npx prettier --check src tests`.
4. Traceability: `aidlc engine sensor-traceability --stage build-and-test`.
