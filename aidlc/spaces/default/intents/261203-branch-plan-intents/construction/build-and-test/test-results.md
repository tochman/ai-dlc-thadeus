# Test Results: US-0059 and US-0060

Run on 2026-12-03, on branch `fix/US-0059-US-0060` at `c04383d7`, with `npx vitest run tests/ --coverage` (exit code 0, 418 s).

| Measure | Result |
|---|---|
| Test files | 229 passed (229) |
| Tests | 3,638 passed, 1 skipped, 0 failed |
| Line coverage, all of `src/**` | 95.15% (floor 80%) |
| Statements / branches / functions | 93.31% / 86.51% / 91.30% |

## Changed files

| File | Lines covered |
|---|---|
| `src/main/planningSync.js` | 97.68% |
| `src/main/features.js` | 87.8% |
| `src/main/parsers/features.js` | 100% |
| `src/main/parsers/intents.js` | 100% |

## Scoped TDD runs

- `tests/main/planningSync.test.js`: 58 passed. The new tests for FR1 and FR2 failed before the fix.
- `features`, `intents` and `projectService` tests: 42 passed. The new tests for FR3 failed before the fix.

## Static checks

- ESLint on `src/main` and `tests/main`: clean.
- Prettier `--check` on `src` and `tests`: clean.

## After merge with main

`origin/main` was merged into the branch at `c0960108` after the run. It brought only three doc files (`docs/FEATURES.md`, the EPIC-04 file and the v0.3.40 release plan) and no code, so the results above still hold.
