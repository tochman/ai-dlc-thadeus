# Performance Test Instructions: US-0081

- **Memory (NFR2):** close every app copy and check that `pgrep -fl thadeus-probe` prints nothing, then run `npm run perf`. The figure is `memoryViewFreeflightMain − memoryStartMain`. The target is under 50 MB, and the baseline is 65.1 MB (`docs/perf/baseline.md`). Do not rewrite the baseline.
- **Time (NFR3):** the 200-session test in `tests/main/freeSessions.test.js` has a 500 ms limit. It is reliable alone. Under the full suite it depends on load.
- **Known limit:** the perf test data writes one line per turn, so a per-turn summary saves almost nothing there. Real journals have many lines per turn.
