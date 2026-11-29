# Integration Test Instructions — US-0906

## Scope

Validate the feature's integration boundaries: main-process plan preview/apply handlers, preload IPC exposure, renderer plan designer interactions, and the existing compiled-app Electron journey.

## Commands

Run the project unit/component suites and the app's built Electron end-to-end suite:

```bash
npx vitest run tests/
npx electron-vite build
npx playwright test
```

The Vitest renderer project uses jsdom, not a real browser engine. The Playwright suite drives the built application through Electron and is the real-app integration evidence. The release workflow uses `xvfb-run -a npx playwright test` on Linux; use the plain command on macOS.

## Pass criteria

- Every command exits 0.
- The plan editor preview/apply behavior and the existing Electron smoke journeys pass.
- Record command, exit code, and test counts in `test-results.md`; record any environment limitation as `Unverified`, not as a pass.
