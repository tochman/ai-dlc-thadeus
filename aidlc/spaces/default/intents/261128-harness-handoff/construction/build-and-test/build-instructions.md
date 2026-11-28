# Build Instructions — US-0807

## Prerequisites

- Node.js version from `.nvmrc` and dependencies already installed.
- No external services or environment variables are required for the local checks.

## Build

Run `npm run build`. This compiles the Electron application and packages the macOS build; verify the command exits successfully.

## Troubleshooting

- If dependencies are missing, install them using the repository's existing lockfile and package-manager setup.
- If native Electron packaging is unavailable on this machine, report the exact failure; do not treat an incomplete command as a successful build.
