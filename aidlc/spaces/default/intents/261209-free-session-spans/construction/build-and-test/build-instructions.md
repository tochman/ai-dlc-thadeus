# Build Instructions: US-1505

## Prerequisites

- Node and npm as for the rest of the repository; `npm ci` once after cloning.
- No new dependencies, environment variables or config files in this story.

## Build

- App bundles: `npx electron-vite build` (main, preload and renderer). Result on 2026-12-10: built in 3.1 s.
- Full macOS package (release only): `npm run build` (electron-vite, licence list, electron-builder). Not run for a story branch; the `release/vX.Y.Z` pull request builds it in CI.

## Verify

- `npx eslint . --max-warnings 0`
- `npx prettier --check .`
- `npx vitest run tests/ --coverage` (80% line floor from `vitest.config.mjs`)

## Troubleshooting

- The build prints an `INEFFECTIVE_DYNAMIC_IMPORT` notice: `Replay.jsx` is loaded lazily by `IntentDetail.jsx` but now also directly by `FreeFlightView.jsx`, so it lands in the main bundle. It is a notice, not an error.
