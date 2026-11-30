# Code Summary: US-0067 Planning sync on a branch with no story

## Changed

- `src/main/planningSync.js`, `recordStep`: one guard after the detached-HEAD check. When the checkout is not the
  target and `ownStories(ctx, place.branch)` is empty (no story id in the branch name and no active intent story), the
  watcher records nothing. The doc comment names `US-0067 FR1`.
- `tests/main/planningSync.test.js`: new test "US-0067 AC1" on `docs/x`: the edited epic stays in the tree and the
  record holds no action.

## TDD

1. Red: `npx vitest run tests/main/planningSync.test.js -t "US-0067"` failed; the epic was stripped back to
   `📋 Planned` on `docs/x`.
2. Green: with the guard, the whole file passes (50 tests), including the FR3 story-branch split (AC2).
3. Neighbours: `archiveCommit`, `fileWrite` and `ipc` tests pass (172). ESLint and Prettier clean on both files.

## Not changed

Story branches, the target branch, `recordContent` (the app's own actions) and the release-file split on story branches.
