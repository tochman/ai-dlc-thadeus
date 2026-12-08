# Test Results

## Sources
- `construction/code-generation/code-summary.md`, `traceability.json`

## Targeted run on `main` after both merges (2026-11-30)
- `npx vitest run --project renderer tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx`: 2 files, 88 tests passed.
- ESLint and Prettier on `PulseView.jsx`, `pulse/scene.js` and the two test files: clean.

## CI
- #206 (US-0421): `verify` passed (full suite with coverage, ESLint, Prettier, gitleaks, end-to-end).
- #207 (US-0422): `verify` was still running on the merge commit when this was written.

## Not run here
- The full suite, by the team rule to run targeted tests only; CI runs it on every pull request.
