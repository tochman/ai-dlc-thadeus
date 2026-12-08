# Unit Test Instructions: US-0083

- **Framework:** vitest, in the `renderer` project (jsdom, Swedish locale), already configured. No config change.
- **During the TDD loop, run one file at a time**, for example:
  ```bash
  npx vitest run tests/renderer/useTicker.test.jsx
  npx vitest run tests/renderer/PulseView.test.jsx
  ```
- **Timers:** `vi.useFakeTimers()` with `vi.setSystemTime`. "No timer" is asserted with `vi.getTimerCount() === 0`, and with no re-render after `vi.advanceTimersByTime(5000)` (a render counter or an unchanged time label).
- **Visibility:** `Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })`, then `document.dispatchEvent(new Event('visibilitychange'))`. Restore it in `afterEach`.
- **Animation frames:** stub `requestAnimationFrame` and `cancelAnimationFrame` with a queue the test flushes at chosen timestamps. Count draws through the canvas context mock that the existing PulseView tests use, or a spy on the draw function.
- **Existing tests:** the current tests of `Waterfall`, `BoltDag`, `AgentProgress`, `Replay` and `PulseView` stay. New cases are added beside them, and no assertion is loosened.
- **Then, once:** the built-app end-to-end tests (`tests/e2e`), and the full suite (`npx vitest run tests/ --coverage`) before Build and Test is approved.
- **Coverage:** `useTicker.js` is new code under the 80% floor and is covered by its own test file.
