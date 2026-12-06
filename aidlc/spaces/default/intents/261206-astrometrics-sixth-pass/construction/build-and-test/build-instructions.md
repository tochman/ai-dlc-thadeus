# Build Instructions — US-0427

- Install: `npm ci` (Node from `.nvmrc`).
- Dev app: `npm run dev`, then open Astrometrics.
- Build: `npx electron-vite build` (output in `out/`, git-ignored).
- Perf: `npm run perf` (builds, then runs `scripts/perf.mjs` with `THADEUS_PERF_HIDDEN=1`; the window never shows and the run fails if it does). `-- --write-baseline` updates `docs/perf/baseline.md`.
- Packaging is unchanged (`build-mac`, `build-linux` in CI on release PRs).
