# Test Results: US-0063

Run 2026-11-29 on branch `fix/US-0063`, in jsdom (vitest `renderer`) and Node (vitest `main`).

| Check | Command | Exit | Result |
|---|---|---|---|
| Scoped renderer tests (this work) | `npx vitest run --project renderer tests/renderer/PulseView.test.jsx` | 0 | 29 / 29 passed |
| Related renderer tests | `npx vitest run --project renderer tests/renderer/` | 0 | 85 passed |
| Full suite + coverage | `npx vitest run tests/ --coverage` | 0 | 3406 / 3407 passed (1 skipped), 218 files; lines 94.5 %, statements 92.67 %, branches 86.18 %, functions 90.49 %; `PulseView.jsx` covered by existing + 3 new tests |
| ESLint | `npx eslint src/renderer/PulseView.jsx tests/renderer/PulseView.test.jsx` | 0 | 0 errors (theme.css ignored by config) |
| Prettier | `npx prettier --check src/renderer/PulseView.jsx src/renderer/theme.css tests/renderer/PulseView.test.jsx` | 0 | clean |

- **Failures:** none.
- **TDD evidence:** the Red runs (FR1 stage ran past the foot bar; FR2 stage height differed before/after first touch; FR3 586px vs 516px) are in `../code-generation/code-summary.md`.
- **Not run here:** the ring in the running app; the manual `.dmg` check covers that before the release.
