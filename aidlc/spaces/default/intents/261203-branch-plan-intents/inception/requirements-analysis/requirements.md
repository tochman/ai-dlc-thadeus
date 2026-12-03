# Requirements: US-0059 and US-0060

Two EPIC-00 fixes, delivered together on one pull request (the person approved bundling them).

## Causes (confirmed in the code)

- **US-0059.** On a story branch, `planAction` (`src/main/planningSync.js`) applies a pick only in a temporary worktree and records it as waiting. It is committed to the app's branch 30 s after the last change and pushed later. Off the target branch, the release list reads the docs from `origin/main` (`loadPlanningFeatures`, `src/main/features.js`). Until the push lands there, the pick is not shown, and `planAction` returns no change that would reload the view. The person saw nothing happen and picked the story again. That made two actions for the same story, and `subjectOf` joins their ids without removing duplicates, hence "plan US-0058, US-0058 for v0.3.32".
- **US-0060.** `mergeIntents` (`src/main/parsers/intents.js`) tags every folder on disk that has no row in `intents.json` as "Missing in intents.json". On a branch where an intent was never committed, its folder can still exist because it holds only git-ignored files (`.aidlc-engine/`, `runtime-graph.json`). It has no `aidlc-state.md`.

## Functional requirements

- **FR1** A story picked in a release from a story branch shows in the release list right away (US-0059).
  - **FR1.1** On a story branch, after a pick in "Add story…", the story is listed in that release and the release's count goes up, the same as on `main`, without waiting for the commit or the push.
  - **FR1.2** The same holds for the other release actions made from a story branch that are still waiting to reach the target: taking a story out of a release, creating a plan, removing a plan.
  - **FR1.3** The change still reaches `main` once, through the existing commit and push. The story branch's working tree and its pull request do not carry it, so the pull request does not undo it.
- **FR2** The app's planning commit names each story once (US-0059).
  - **FR2.1** `subjectOf` lists a story id once per release, even when several waiting actions name it.
- **FR3** A folder with no state file is not called missing from `intents.json` (US-0060).
  - **FR3.1** An intent folder that has no `aidlc-state.md` and no row in `intents.json` is left out of the intent list. It does not show the "Missing in intents.json" tag.
  - **FR3.2** A folder that has an `aidlc-state.md` but no row still shows the tag, as today.

## Non-functional requirements

- **NFR1** Test first: each of FR1.1, FR2.1, FR3.1 and FR3.2 has a test that fails before the fix and passes after it.
- **NFR2** Line coverage stays at or above 80%. ESLint and Prettier stay clean.
- **NFR3** Reading the release list on a story branch does not get noticeably slower: no new worktree or network call per read.

## Constraints

- No change to how or where the plan is committed and pushed (US-0606, US-0607, US-0608).
- The UI keeps the LCARS look. No new texts are expected; any new text goes through `t()` in both locales.

## Assumptions

- [assumption] Leaving the folder out (FR3.1) is enough. Naming the branch it lives on is optional in the story, and it is skipped: it would need a git lookup per folder.
- [assumption] FR1 can be met from the waiting actions the app already records, applied over what is read from `origin/main`. The mechanism is settled in the code plan.

## Out of scope

- US-0610, which later replaces the read side for every planning change.
- Editor saves and the docs watcher on a story branch (already split by US-0608).

## Open questions

None.
