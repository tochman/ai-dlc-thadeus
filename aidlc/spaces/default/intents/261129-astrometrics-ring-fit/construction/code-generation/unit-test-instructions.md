# Unit Test Instructions: US-0063

- **Command**: `npx vitest run --project renderer tests/renderer/PulseView.test.jsx`
- **Expected coverage targets**: no Unit-specific target. The 80% line floor over `src/**` is checked by Build and Test on the full suite (`npx vitest run tests/ --coverage`), in a command of its own.
- **Mocking**: jsdom has no layout. Stub `ResizeObserver` with `vi.stubGlobal`, and patch `HTMLElement.prototype.getBoundingClientRect` per class (`.terminal-footbar`, `.pulse-stage`, `.pulse-harness-legend`, `.pulse-foot`), as the existing "down to the foot bar (step 16)" test does. Restore the original in `finally`.
- **Test data**: foot bar top 900, stage top 200, legend height 40, foot height 60; the expected stage height leaves room for both, and it is the same with and without touches.
