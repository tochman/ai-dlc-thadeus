# Build Instructions: US-1509 Free flight overhaul

No new dependency and no new configuration. From the workspace root:

1. Install: `npm ci` (Node 22).
2. Build the app: `npm run build` (electron-vite, then electron-builder; it also writes `dist/THADEUS-<version>-universal.dmg`).
3. Check the build: the end-to-end run below starts the built app hidden.
4. Lint and format: `npx eslint .` and `npx prettier --check .` (both run in CI and block the merge).

Troubleshooting: if the end-to-end run cannot find the app, rerun `npm run build`. The design-pass and frame-join tests skip unless `THADEUS_PERF_HIDDEN=1` is set, so the window never opens on screen.
