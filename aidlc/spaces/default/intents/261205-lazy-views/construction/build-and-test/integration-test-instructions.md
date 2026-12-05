# Integration Test Instructions: US-0082

- Built-app end-to-end tests (Playwright through Electron, `tests/e2e`) after a build. They ran unchanged: 34/34.
- Renderer tests that render `ProjectView`, `IntentDetail`, `ArtifactReader` users: `npx vitest run --project renderer`.
