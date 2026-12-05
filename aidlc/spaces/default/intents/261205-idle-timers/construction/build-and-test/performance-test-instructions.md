# Performance Test Instructions: US-0083

- Close other copies of the app (`pgrep thadeus-probe` is empty), then run `npm run perf`.
- The figure to read is average idle CPU over 60 s, summed across all the app's processes. The target is under 2%, against the 1.5% baseline in `docs/perf/baseline.md`.
- Result on 2026-12-05: 1.15%.
