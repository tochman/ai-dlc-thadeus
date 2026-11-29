# Build Instructions — US-0906

## Prerequisites

- Node.js and npm versions supported by the repository.
- Install dependencies with `npm ci` only if `node_modules` is absent or out of sync; no dependency changes are planned.

## Build

Run `npm run build`. This runs `electron-vite build`, generates third-party license data, and packages the macOS application with electron-builder.

## Verify

- Require exit code 0.
- Confirm the Electron main, preload, and renderer bundles were produced under `out/` and packaging completed.
- The build writes generated files under `out/` and build artifacts; do not treat those generated files as source changes.

## Troubleshooting

- If native module setup fails, verify the installed Node/Electron versions and rerun the repository's documented install only after identifying the mismatch.
- If packaging fails after `electron-vite build`, report the packaging error separately from bundle compilation; do not weaken security or packaging settings.
