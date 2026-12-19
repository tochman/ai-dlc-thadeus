# Code Summary: U1 u1-free-membership (US-0098)

## Files

- Source: `src/main/journal.js`, `src/main/agentAdapters.js`, `src/main/journalBackfill.js`, `src/main/freeSessions.js`, `src/shared/turnKind.js`, `src/shared/freeQualification.js`; outside the plan: `src/main/agentEvents.js`, `src/main/ipc.js` (3 lines, see deviation 1).
- Tests: `tests/main/journal.test.js`, `agentAdapters.test.js`, `journalBackfill.test.js`, `turnKind.test.js`, `freeQualification.test.js`, `freeSessions.test.js`.

## Key decisions

- The turn's end line (`stop`/`idle`/`error`) carries `paths`, `headBefore`/`headAfter` and `writesProject`; tool lines keep `path`. Rebuilt turns get `paths` and `writesProject`, no heads (transcripts hold none).
- `shellWritesProject` is the known write list (ADR-003), marked `ponytail:`; no command text is stored (NFR3).
- `byShard` is gone (ADR-002). A framework run carries forward only while the following turn writes that framework's record folder (`aidlc/` for AI-DLC; `specs/` or `.specify/` for Spec Kit), marked `ponytail:` (assumes default folders). Turns before the command are never marked (FR1.4).
- Mostly-free: free share = changed project files + commits from free turns, counted per turn; a file changed in both kinds counts once for each (`ponytail:`). A session whose only change is `writesProject` qualifies.
- Index version 4 keeps per-turn paths, heads and `writesProject`; commits are those inside the session's own turns (FR1.7). Cost per kind needed no new code: `cost` already comes from the free buckets.

## Tests

Unit command: 7 files, 228 tests pass (192 before). ESLint and Prettier clean on touched files. Neighbouring main tests (journalGit, agentAdaptersPulse, agentEvents*, agentHooksFlow, ipc, freeShare*): 320 pass. Each Red step failed first (excerpts in the developer's report: missing `shellWritesProject`, missing paths/heads, shard rule still present, missing `turnDidProjectWork`, commits counted first-to-last). Not run here: the full suite and coverage, which Build and Test runs.

## Deviations from the plan

1. `agentEvents.js` gained a `rootOf` dependency and `ipc.js` passes `rootOf: (id) => projects.get(id)?.root`, so opencode paths are resolved in the running app (FR1.6).
2. Turn kind is not saved in index v4 (ADR-001 says it is): kind depends on audit rows that can arrive later, so it is worked out from the saved lines when the list is built, still without reading journals (NFR1).
3. The end of a framework run is defined by writes to its record folder; the design did not define "framework activity". US-1508 tests were rewritten to match.
4. Existing tests that put a commit between turns now put it inside a turn (`endHead` option in the test helper), since FR1.7 changes that behaviour.
