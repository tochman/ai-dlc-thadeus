# Build Instructions: US-0429

1. Install dependencies: `npm ci` (Node from `.nvmrc`; Electron comes from devDependencies).
2. Development build, which the perf check uses: `electron-vite build --mode development` (it runs inside `npm run perf:check`).
3. Production build, which the profiles and budgets use: `npm run build`.
4. Check the build:
   - `npx eslint .`
   - `npx prettier --check .`
   - `npx vitest run tests/ --coverage`
5. Perf check, with the window hidden: `THADEUS_PERF_HIDDEN=1 npm run perf:check`. In CI this runs as `xvfb-run -a npm run perf:check -- --steady`.

## Troubleshooting

- `out/` holds the last build. A perf run against an old build measures old code, so rebuild first.
- If perf budgets fail on a busy machine, close other heavy apps and run again. Never loosen a budget to make a run pass.
