# Code summary (US-0072)

- `tests/e2e/frameStats.js`: new `frameLimitApplies(cpu, env, platform)`, false only at CPU above 1× with `CI` set on `darwin`.
- `tests/e2e/motion.spec.js`: US-0050 (b) asserts the median p95 <= 20 ms only where `frameLimitApplies` says so; on the CI Mac at CPU 6× it logs the median with "(reported, not enforced on the CI Mac)". Frame count and virtualization checks unchanged.
- `tests/main/frameStats.test.js`: 3 new unit tests (AC1-AC3).

## Results
- Red: 3 failed (`frameLimitApplies` not a function). Green: 7/7.
- ESLint and Prettier clean.
- The end-to-end check runs in CI (verify on Linux enforces 6×; build-mac reports it).
