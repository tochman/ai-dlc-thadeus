# Unit test instructions (US-0072)

## Setup
vitest 5.1.0, `main` project (node). No new setup.

## Run this unit's tests
- `npx vitest run --project main tests/main/frameStats.test.js`
- The end-to-end check: `npx playwright test tests/e2e/motion.spec.js` after `npm run build` (runs in CI on verify and build-mac).

## Tests
- New: `frameLimitApplies` is false only at CPU above 1× with `CI` set on `darwin` (AC1).
- New: it is true at CPU 6× on Linux CI and on a local Mac (AC2).
- New: it is true at CPU 1× on CI macOS, Linux CI and locally (AC3).
- Changed: US-0050 (b) asserts the 20 ms limit only where the helper says it applies; elsewhere it logs the median p95.

## Coverage
Test code only; `src/**` coverage is unchanged.

## Mocks and data
None. The env and platform are passed in as plain values.
