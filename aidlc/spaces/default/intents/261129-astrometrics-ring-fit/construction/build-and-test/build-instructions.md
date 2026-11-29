# Build Instructions: US-0063

- **Dependencies:** none new. Uses existing vitest renderer project (jsdom) and ESLint/Prettier already configured.
- **Environment:** jsdom has no layout; tests stub `ResizeObserver` and `getBoundingClientRect` per class.
- **Build:** `npx electron-vite build` (full package build runs at release time); renderer tests run with `npx vitest run --project renderer tests/renderer/PulseView.test.jsx`.
- **Verify:** the build prints `✓ built`; the scoped test command exits 0.
