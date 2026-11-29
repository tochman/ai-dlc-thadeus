# Build Instructions — US-0420

## Prerequisites

- Node.js and npm versions supported by the repository's `.nvmrc` and `package-lock.json`.
- Dependencies already installed with `npm ci` when setting up a clean checkout. No new dependency is required for this story.

## Build

Run the repository build:

```bash
npm run build
```

This runs the Electron Vite production build, generates the third-party license report, and packages the macOS application. A successful exit verifies compilation, bundling, license generation, and packaging.

## Verification and troubleshooting

- Confirm the command exits with status 0 and produces the expected application build output.
- If dependency installation or native-module compilation fails, verify the Node version against `.nvmrc`, then install the lockfile dependencies with `npm ci` and rerun the build.
- Do not alter dependency versions or build configuration to bypass a failure.
