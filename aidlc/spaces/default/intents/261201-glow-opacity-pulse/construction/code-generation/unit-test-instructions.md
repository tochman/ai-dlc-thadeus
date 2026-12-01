# Unit test instructions (US-0071)

## Setup
vitest 5.1.0, `main` project (node). Playwright 1.65 for the built-app e2e. No new setup.

## Run this unit's tests
- `npx vitest run --project main tests/main/theme.test.js`
- `npx vitest run --project renderer tests/renderer/IntentDetail.test.jsx tests/renderer/noNativeTitle.test.jsx`
- Throttled frame check (after `npx electron-vite build`): `npx playwright test tests/e2e/motion.spec.js`

## Tests
- New: no keyframes used by an endless animation animate `box-shadow` (AC1, AC4).
- Updated: busy glow keeps block edges aligned (resting and peak shadows keep `inset 0 0 0 1px`); update-run reduced-motion still look (AC2).
- E2E: US-0050 (b) with the CPU slowed 6×, p95 ≤ 20 ms (AC3).

## Coverage
CSS and tests only; no `src/**/*.js` lines change. The 80% line floor is checked by Build and Test on the full suite in CI.

## Mocks and data
None. The theme tests read `src/renderer/theme.css` as text.
