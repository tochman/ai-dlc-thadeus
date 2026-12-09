# Build Instructions: US-0430

1. `npm ci` (no new dependencies in this story).
2. Tests: `npx vitest run tests/ --coverage`.
3. Lint and format: `npx eslint .` and `npx prettier --check .`.
4. Perf: `npm run perf:check` builds the app and runs every scenario with a hidden window (`THADEUS_PERF_HIDDEN=1`). Single scenarios: `node scripts/perf.mjs --only <astrometrics-heavy|bridge-shown|view-switch|watcher-handles|free-flight>`, add `--profile` for a CPU trace.
5. Bridge look screenshots: `npx playwright test tests/e2e/bridgeLook.spec.js` (hidden), output in `tests/.tmp/bridge-look/`.
