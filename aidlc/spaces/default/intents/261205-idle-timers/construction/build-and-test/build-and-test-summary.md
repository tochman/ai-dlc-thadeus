# Build and Test Summary: US-0083

- **Verdict:** pass with two accepted failures, both outside this change. See `test-results.md`; they are followed up in US-0086.
- **Idle CPU:** 1.15% against the 1.5% baseline and the 2% target.
- **Timers:** none run while nothing is open or the window is hidden. Astrometrics is capped at 30 fps.
- **Checks:** 3,907 of 3,910 tests pass. ESLint and Prettier are clean. No new dependency.
- **Decision recorded:** Replay also ticks while paused and following the live edge, which keeps the US-0308 FR6 live-follow behaviour.
