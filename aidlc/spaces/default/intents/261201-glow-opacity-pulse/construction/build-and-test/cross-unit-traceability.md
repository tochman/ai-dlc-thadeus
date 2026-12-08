# Cross-unit traceability (US-0071)

One unit. Every acceptance criterion has a test.

| Requirement | Story | Covered by |
|---|---|---|
| AC1 endless glows animate only opacity | US-0071 | `tests/main/theme.test.js` (endless glows run on the compositor) |
| AC2 still look under reduced and off motion | US-0071 | `tests/main/theme.test.js` (busy glow keeps block edges aligned, update-run reduced motion) |
| AC3 p95 ≤ 20 ms with the CPU slowed 6× | US-0071 | `tests/e2e/motion.spec.js` (US-0050 (b) CPU 6×) |
| AC4 failing test before the fix | US-0071 | Red run recorded in `test-results.md` |
