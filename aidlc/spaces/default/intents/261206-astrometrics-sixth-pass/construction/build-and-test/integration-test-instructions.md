# Integration Test Instructions — US-0427

- Store → scene: `npx vitest run --project main tests/main/pulse.test.js` (touch cap with the 15-minute window).
- Scene → view: `npx vitest run --project renderer tests/renderer/PulseView.test.jsx` (one long-lived loop, 33 ms cap, stage refit, device pixels).
- Window options: `npx vitest run --project main tests/main/windowOptions.test.js` (hidden perf window).
- End to end: the Playwright tests in `tests/e2e` run in CI on every PR (`verify`).
