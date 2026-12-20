# Test instructions: US-9901

- **Red and green check:** `tests/e2e/motion.spec.js`, test "US-0050 (b)" (25 intents, 2,000 events, CPU 1× enforced at 20 ms p95). Build first (`npm run build` or the e2e script's build step), then run only that test with Playwright `-g "US-0050 \(b\)"`. Run it 3 times and use the median.
- **Baseline:** the same test on the v0.4.8 tag in a temporary worktree, on the same Mac.
- **Unit test (if the cause is a re-render or effect):** a renderer test in `tests/renderer/` that fails before the fix (render or call count on entering the list or the Timeline tab).
- **No regressions:** `npm run test:visual` with unchanged baselines; renderer tests for `IntentList`, `IntentDetail`, `FreeFlightView`, `PulseView`; ESLint; Prettier. The full suite with coverage runs once in Build and Test.
