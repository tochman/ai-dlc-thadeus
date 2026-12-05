# Test Results: US-1507

Run on 2026-12-05 in a clean copy of `feat/US-1507` at `d89916f4`, with current `origin/main` merged in. A clean copy, because the working tree held an older plugin file the running app had written.

| Check | Result |
|---|---|
| Full suite `npx vitest run tests/ --coverage` | 3,948 passed, 2 skipped (3,950), 247 files |
| Line coverage | 95.44% (floor 80%) |
| ESLint `src tests scripts` | clean |
| Prettier `--check .` | clean |

## After merge with main

- **What was wrong:** the first full run, after merging `main`, had 1 failure: `opencodePlugin.test.js`, "the first main session after the app wrote handoff-new carries thadeusHandoff… (FR2.5)".
- **Cause:** `f3e891db chore: sync .thadeus` on `main`, the app's own sync commit, included `.opencode/plugins/thadeus-dialog.js`. The running app is an older version; it installs its bundled copy of the plugin over the file in this repo, and its next sync committed that copy. That undid US-0085's OpenCode handoff fix (#247) on `main`.
- **Fix:** the file was restored to its #247 version in `d89916f4` on this branch, so it goes back to `main` with this pull request.
- **New results:** the table above.
- **Lesson:** while an installed app older than the repo is running, it can write its old plugin over the repo's. Check `git diff` on `.opencode/` before a merge until the installed app is v0.4.2 or later.

## Not checked here

- The layout in the built app: the list stays inside its view and doesn't cover the terminal (FR2). Tests can't see the layout.

## Loop-Back Log

None.
