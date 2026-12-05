# Build Instructions: US-0082

- `npm ci`, then `npx electron-vite build` (output in `out/`).
- The size check `npx vitest run tests/main/bundleSize.test.js` needs that build; without it the test is skipped.
