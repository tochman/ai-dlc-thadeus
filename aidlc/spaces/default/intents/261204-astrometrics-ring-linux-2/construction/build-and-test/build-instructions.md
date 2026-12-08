# Build Instructions — Astrometrics ring fix (US-0077)

## Dependencies

- Node from `.nvmrc`; `npm ci`. No new dependency: chokidar v4 already supports `usePolling`.

## Environment

- No env vars or local services needed. Linux polling turns on by itself when `process.platform === 'linux'`.

## Build

- `npm run build` — electron-vite bundle plus electron-builder; on macOS it writes `dist/THADEUS-<version>-universal.dmg`.
- Linux `.deb` is built by the `build-linux` job in `.github/workflows/release.yml` (Ubuntu 22.04) on a `release/vX.Y.Z` pull request or tag.

## Verify

- `npx eslint .` and `npx prettier --check .` — both clean.
- `npx vitest run tests/ --coverage` — full suite with the 80% line floor from `vitest.config.mjs`.

## Troubleshooting

- Linux: if file marks still miss, check the app is the new build (About shows the version); polling needs no inotify watch limit raise.
- A large repo on Linux costs one `stat` per non-ignored file per second (`ponytail:` note in `src/main/watcher.js`).
