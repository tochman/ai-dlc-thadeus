# Integration Test Instructions: US-0083

- Built-app end-to-end tests (Playwright through Electron, `tests/e2e`) after a build, unchanged.
- Renderer tests that render the changed components through their parents: `npx vitest run --project renderer`.
