# Build Instructions — 261219-v049-fixes

## Prerequisites

- Node and npm as the repo pins them; `npm ci` installs everything. This intent adds no dependency.
- macOS for the screenshot tests (`tests/visual`): their baselines are tied to this machine.

## Build

- App bundle: `npx electron-vite build` (also the first step of `npm run test:visual` and `npm run perf:check`).
- Packaged `.dmg`: `npm run build` (release only; not run here).

## Checks

- Full suite with coverage: `npx vitest run tests/ --coverage` (projects `main`, `renderer`, `scripts`; 80% line floor in `vitest.config.mjs`).
- ESLint: `npx eslint .` — Prettier: `npx prettier --check .`
- Screenshot tests: `npm run test:visual` (own config `playwright.visual.config.mjs`, never in CI).
- Perf budgets (NFR1): `npm run perf:check` (budgets in `docs/perf/budgets.json`).

## Troubleshooting

- The `scripts` project's timed tests (`dialogScriptReply`) can miss their 100 ms limit when the machine is loaded; rerun that file alone before treating it as a failure.
- Vitest prints no coverage report when any test fails: fix the failures, then rerun for the figure.
- After a label-only change, rewrite screenshot baselines with `--update-snapshots=all`; the plain flag keeps baselines that differ by under 1%.
