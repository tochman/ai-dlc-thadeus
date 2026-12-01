# Test results (US-0071)

## Targeted run (2026-12-01, local Mac)
- `npx vitest run --project main tests/main/theme.test.js`: 38 passed of 38 (Red before the fix: 1 failed, 37 passed).
- `npx vitest run --project renderer tests/renderer/IntentDetail.test.jsx tests/renderer/noNativeTitle.test.jsx`: 25 passed of 25.
- `npx playwright test tests/e2e/motion.spec.js` (after `npx electron-vite build`): 3 passed of 3.
  - US-0050 (b) CPU 1×: 155 frames, p95 17.6 ms, max 20.6 ms.
  - US-0050 (b) CPU 6×: 150 frames, p95 19.6 ms, max 199.7 ms (33 ms before the fix).
- `npx eslint src tests`: clean. `npx prettier --check src tests`: clean.

## CI
- The full suite with coverage, ESLint, Prettier and the built-app e2e run in `verify` on the pull request; `build-mac` re-runs the frame check on the release pull request #209.

## Not run here
- The full suite with coverage (CSS and tests only; no `src/**/*.js` lines changed). CI runs it.
- Risk: the 6× run sits at 19.6 ms against a 20 ms limit. US-0057 (median of 3 runs) stays planned.
