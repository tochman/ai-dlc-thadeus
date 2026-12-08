# Test Results — US-1504

Run on 2026-12-08 on branch `feat/US-1504`. It contains `main` up to e62c9f36 (v0.4.4); `main` gained only `.thadeus` sync commits since then, with no code changes.

| Check | Command | Result |
|---|---|---|
| Full suite with coverage | `npx vitest run tests/ --coverage` | 259 files, 4,215 passed, 1 skipped, 0 failed |
| Line coverage (floor 80%) | same run, v8 | 95.68% lines, 93.83% statements, 87.15% branches, 91.75% functions |
| ESLint | `npx eslint .` | clean (exit 0) |
| Prettier | `npx prettier --check .` | all files formatted |
| Story tests (Code Generation) | see `unit-test-instructions.md` | 95 passed, 0 failed; `journalBackfill.js` 98% lines on its own |

The skipped test was already skipped before this story.

## Not run here

- Playwright built-app tests (`tests/e2e`). CI runs them on the pull request.
- The manual `.dmg` check. That belongs to the v0.4.5 release.
- opencode subagent rebuild against real data: this machine has no opencode session with `parent_id`, so it is covered by fixtures only.
