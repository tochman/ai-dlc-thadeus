# Build Instructions: US-0080

- **Install:** `npm ci` (Node from `.nvmrc`). No new dependency.
- **Build:** `npm run perf` runs `electron-vite build` first, then `node scripts/perf.mjs` against `out/main/index.js`.
- **Write the baseline:** `npm run perf -- --write-baseline` replaces only the current platform's section of `docs/perf/baseline.md`.
- **Environment:** none. Each run makes its own temporary user data folder, fixture project and stand-in tools, and removes them when it ends.
- **Troubleshooting:**
  - Close other copies of the app first. Extra Electron processes take CPU and slow startup.
  - A run that stops names the step that failed.
  - The Node warning about `"type": "module"` comes from importing `tests/e2e/standInTools.js` and can be ignored.
