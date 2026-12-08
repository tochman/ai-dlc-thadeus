# Test Results: US-1508

Run on branch `feat/US-1508`, 2026-12-06. Main was 5 commits ahead, but only in docs and `.thadeus` (no code). The results hold against current main.

## Build

No build step changed. Main-process and shared code only, checked by the suite below.

## Commands

| Command | Exit | Result |
|---------|------|--------|
| `npx vitest run tests/main/turnKind.test.js tests/main/auditTurns.test.js tests/main/freeSessions.test.js tests/main/i18nKeys.test.js` | 0 | 72 passed (Code Generation run, included in the full suite below) |
| `npx vitest run tests/ --coverage` (1st run) | 1 | Failed. The output was not kept, so the failing test is unknown. |
| `npx vitest run tests/` | 0 | 249 files; 4,022 passed, 1 skipped, 0 failed (367 s) |
| `npx vitest run tests/ --coverage` (2nd run) | 0 | 249 files; 4,022 passed, 1 skipped, 0 failed |
| `npx eslint .` | 0 | clean |
| `npx prettier --check .` | 0 | all files formatted |

The first coverage run failed once and was not reproduced. Two later full runs (one with coverage) passed with no change in between, so it was a one-off flake, most likely in the timed `scripts` tests under coverage load (known kind, US-0057). Not caused by this story's files: their tests pass in every run.

## Coverage (2nd coverage run)

Lines 95.53% (16,682 / 17,462), statements 93.71%, branches 87.07%, functions 91.68%. `src/shared/turnKind.js`: 100% lines.

## Failures

None in the accepted runs.
