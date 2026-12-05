# Performance Test Instructions: US-0082

- Close other app copies (`pgrep thadeus-probe` empty), then `npm run perf` (three runs, compared with `docs/perf/baseline.md`).
- Bundle: `tests/main/bundleSize.test.js` after a build; main chunk under 2 MB.
- Result: startup 560 ms vs 910 ms; main bundle 3.19 MB to 1.86 MB.
