# Build Instructions: US-0094

No build change. `npm ci`, then `npm run perf:check -- --steady` (it builds the dev bundle with electron-vite, then runs `scripts/perf.mjs`). In CI it runs under `xvfb-run -a` on Linux.
