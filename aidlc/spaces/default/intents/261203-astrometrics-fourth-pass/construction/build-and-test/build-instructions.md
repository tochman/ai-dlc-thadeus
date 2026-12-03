# Build instructions: US-0425

No build change in this story: no new dependency (NFR2), no config change.

1. `npm ci`
2. `npx electron-vite build`: builds main, preload and renderer. Succeeded on feat/US-0425.
3. Lint and format the touched files:
   - `npx eslint src/renderer/pulse/scene.js src/renderer/PulseView.jsx tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx`
   - `npx prettier --check src/renderer/pulse/scene.js src/renderer/PulseView.jsx src/renderer/theme.css tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx`
4. Full suite with coverage: `npx vitest run tests/ --coverage` (floor 80% line coverage, `vitest.config.mjs`).
