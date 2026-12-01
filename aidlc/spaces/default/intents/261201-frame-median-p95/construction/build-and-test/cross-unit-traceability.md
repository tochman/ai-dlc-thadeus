# Cross-unit traceability (US-0057)

One unit. AC1 and AC3 go to `median` and `p95` in `tests/e2e/frameStats.js` and their use in `tests/e2e/motion.spec.js`; AC2 is the unchanged 20 ms assertion there. Tested by `tests/main/frameStats.test.js` and the built-app run in `test-results.md`. No app code changed.
