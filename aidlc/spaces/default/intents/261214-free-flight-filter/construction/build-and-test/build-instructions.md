# Build Instructions: US-1510

The story adds no dependency, setting or environment variable.

1. Install: `npm ci` (only on a fresh clone; `postinstall` rebuilds the native app deps).
2. Build the app bundles: `npx electron-vite build`. Exit 0 is success.
3. Package (release only, not part of a story): `npm run build:mac` or `npm run build:linux`.
4. Checks: `npx vitest run tests/ --coverage`, `npx eslint . --max-warnings 0`, `npx prettier --check .`.

Troubleshooting: if a native module fails to load in tests or the app, run `npm rebuild` or `npx electron-builder install-app-deps`. A red `featureDocsStatus` test means the story's markers in `docs/FEATURES.md` and its epic file are out of date, not that the code is broken.
