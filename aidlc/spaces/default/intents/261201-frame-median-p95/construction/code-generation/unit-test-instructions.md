# Unit test instructions (US-0057)

## Setup
vitest 5.1.0, `main` project (node). No new setup.

## Run this unit's tests
- `npx vitest run --project main tests/main/frameStats.test.js`
- The end-to-end check: `npx playwright test tests/e2e/motion.spec.js` after `npm run build` (runs in CI on build-mac).

## Tests
- New: `p95` returns the 95th-percentile frame time as the check computes it today.
- New: `median` of three p95 values returns the middle one, so one slow run (30 ms beside 17 and 18) gives 18 and passes; two slow runs (21, 22 beside 17) give 21 and fail (AC3).
- Changed: US-0050 (b) at CPU 1x and 6x measures three runs, logs each run's p95 and asserts the median at or under 20 ms (AC1, AC2).

## Coverage
Test code only; `src/**` coverage is unchanged. The 80% floor is checked in CI.

## Mocks and data
None. Frame lists are built inline.
