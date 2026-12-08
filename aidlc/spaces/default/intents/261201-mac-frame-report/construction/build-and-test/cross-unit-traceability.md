# Cross-unit traceability (US-0072)

One unit.

| AC | Code | Tests |
|---|---|---|
| AC1 CPU 6× reported, not enforced, on the CI Mac | `tests/e2e/frameStats.js` `frameLimitApplies`; `tests/e2e/motion.spec.js` | `tests/main/frameStats.test.js` AC1 |
| AC2 CPU 6× enforced on Linux CI and a local Mac | same | AC2; local e2e run (6× enforced, 18.4 ms) |
| AC3 CPU 1× enforced everywhere | same | AC3; local e2e run (1×, 17.7 ms) |
