# Build Instructions: US-0095

Run from the workspace root on branch `fix/US-0095`.

1. `npm ci` (only when `node_modules` is missing or out of date).
2. `npm run build`: builds the renderer and packages the universal macOS `.dmg` under `dist/`.
3. `npx vitest run tests/renderer/PulseView.test.jsx`: the fix's own tests.
4. Once, before approval: `npx vitest run tests/ --coverage`, `npx eslint . --max-warnings 0`, `npx prettier --check .`.

No new dependency, configuration or environment variable. `main` had no new code or test commits since the branch was made, so no merge was needed.
