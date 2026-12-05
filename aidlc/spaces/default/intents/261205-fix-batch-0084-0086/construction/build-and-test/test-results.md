# Test Results: US-0084, US-0085, US-0086

Run on 2026-12-05 in a temporary combined tree: current `origin/main` with `feat/US-0086`, `feat/US-0084` and `feat/US-0085` merged in, in that order. That is the order they will merge, so each story's "done" holds against the others too. The only conflict was in `docs/features/epic-00-fixes.md` (status lines); it does not touch code and is settled per branch at merge.

| Check | Result |
|---|---|
| Full suite `npx vitest run tests/ --coverage` | 3,940 passed, 2 skipped (3,942), 247 files |
| Line coverage | 95.44% (floor 80%) |
| ESLint `src tests scripts` | clean |
| Prettier `--check .` | clean |
| US-0086, three full runs in its own worktree (Code Generation) | both target tests passed all 3 times; other load-dependent failures in runs 1–2 while the other two builds ran |
| Per-track tests (Code Generation) | US-0084: `updater` 34, `UpdateNotice` 18. US-0085: 1372 of 1373 renderer tests, the one failure being SpeckitRules, fixed by US-0086 |

## Not checked here

- US-0084 on a real Ubuntu machine (NFR1.2): the hand check before the release tag. The root cause is deduced from the code and the tools' output.
- US-0085 against real OpenCode: whether `/new` sends `session.created` at once.

## Loop-Back Log

None.
