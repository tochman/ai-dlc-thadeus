# Code Summary — US-1504: Rebuild free sessions from agent transcripts

## Files

New:
- `src/main/journalBackfill.js`: finds the project's transcript folder, maps a transcript to journal lines, decides what to rebuild, does the safe replace, and runs the scan and watcher (FR1–FR5, FR7, NFR1–NFR3)
- `tests/main/journalBackfill.test.js` (26 tests) and `tests/fixtures/transcripts/claude/` (sample transcripts, a decoy from another project, a broken one, a grown one)

Changed:
- `src/main/freeSessions.js`: `rebuilt` mark and backfill `error` on sessions (FR6.1, FR5.2)
- `src/main/ipc.js`: one backfill per project on open, closed on project close and quit; `freeflight:changed`; `freeflight:list` also returns `sources` (FR2, FR7.3)
- `src/main/journal.js`: exports `assertPlainDir`, `SESSION_ID`, `COMMAND` so the backfill reuses them
- `src/main/opencodeDb.js`: read-only `readOpencodeSessions`, `readOpencodeSessionRows` (FR7.2)
- `src/preload/index.js`: `freeFlight.onChanged`
- `src/renderer/FreeFlightView.jsx`: "rebuilt" badge in the list and detail, rebuild error line, "source not available" line (FR6.2, FR5.2, FR7)
- `src/shared/locales/{sv,en}.json`: the new texts
- `tests/main/freeSessions.test.js` (+2), `tests/renderer/FreeFlightView.test.jsx` (+3), `tests/main/ipc.test.js` (stubs the backfill so no test reads the real `~/.claude/projects` or `opencode.db`)
- `docs/features/epic-15-free-flight.md`: opencode spike result under US-1504

## Key decisions

- opencode spike (2026-12-08): usable. A `user` row starts a turn, `idle` ends it, and tool calls sit in the `assistant` row's content. opencode sessions are rebuilt like Claude Code's and picked up on the existing 10 s opencode timer (there is no file to watch). Subagents (`parent_id`) follow the schema but could not be checked against real data on this machine.
- Other tools (Codex, Kiro, and so on) show as not available, reason `noReader`, and only when the project has their folders.
- A rebuild never writes over a journal the hooks started in the meantime. The small race that is left carries a `ponytail:` comment.
- An unchanged broken transcript is not read again on every pass.

## Tests

- Story command: 95 passed, 0 failed across the 4 story files. `tests/main/ipc.test.js` (165) and `journal.test.js` also pass.
- `src/main/journalBackfill.js`: 98% line coverage on its own.
- ESLint and Prettier are clean on every changed file.
- Not run in this stage: the full suite and the project-wide 80% coverage check. Build and Test runs both.

## Deviations from the plan

- The database-reader test was written after the readers, not before.
- Rebuilt lines carry no `git` or `path`, so rebuilt sessions show no commits or changed files.
- A failed rebuild's error only shows when an earlier good journal exists.
- The locale files are `src/shared/locales/`, not `src/renderer/i18n/`. The preload and opencode reader changes were not in the plan's file list.
