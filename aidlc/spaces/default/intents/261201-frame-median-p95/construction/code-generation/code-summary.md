# Code summary (US-0057)

- `tests/e2e/frameStats.js` (new): `p95(frames)` and `median(values)`.
- `tests/e2e/motion.spec.js`: US-0050 (b) now measures three runs per CPU rate in one app session, logs each run's p95, and asserts the median p95 <= 20 ms (limit unchanged), more than 60 frames per run and the Timeline still virtualized.
- `tests/main/frameStats.test.js` (new): 4 unit tests, including one slow run passing (17, 30, 18 -> 18) and two slow runs failing (21, 22, 17 -> 21).

## Results
- Red: unit tests failed on the missing module. Green: 4/4.
- ESLint and Prettier clean; `npm run build` ok.
- Playwright motion.spec 3/3: CPU 1x median 17.6 ms; CPU 6x runs 18.7, 18.7, 18.1, median 18.7 ms.
