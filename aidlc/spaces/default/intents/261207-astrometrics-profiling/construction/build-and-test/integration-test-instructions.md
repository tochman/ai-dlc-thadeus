# Integration test instructions (US-0428)

Minimal strategy: no new integration tests. The main-to-renderer path (watcher, then cost refresh, then IPC, then lists) is covered by the unit tests named in `test-results.md` and the existing `tests/main/ipc.test.js`. The built-app Playwright tests (`tests/e2e`) run unchanged in CI.
