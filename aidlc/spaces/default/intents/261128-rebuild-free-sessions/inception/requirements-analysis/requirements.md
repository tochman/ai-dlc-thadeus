# Requirements — US-1504: Rebuild free sessions from agent transcripts

Release: v0.4.5. Epic: EPIC-15. Source: GitHub issue #110, story text in `docs/features/epic-15-free-flight.md`.

## Intent analysis

The Free flight view (US-1503) only knows sessions that the app's hooks journaled (US-1501). Work done in a terminal while the app was closed, or before free flight existed, is missing. The goal is a complete Free flight history for this project, rebuilt from the agent's own transcripts, without leaking prompt or message text and without reading anything outside the project.

Type: enhancement, one main-process module plus small view changes. Complexity: standard.

## Functional requirements

**FR1 — Rebuild from Claude Code transcripts**
- FR1.1 For each Claude Code transcript of this project that has no hook journal, write a rebuilt journal `.thadeus/journal/claude-<sessionId>.jsonl` with the same turns, tool calls and subagents the transcript holds, in the line format US-1501 defines. [Q4]
- FR1.2 The rebuilt journal holds no prompt text, tool input or message text; only the fields `agentActivity.js` copies, turn numbers and the prompt's leading slash command.
- FR1.3 Every rebuilt line is marked as rebuilt, so it can be told apart from a hook-written line.

**FR2 — When the scan runs** [Q1: A]
- FR2.1 The scan runs automatically when a project opens, without any action from the person.
- FR2.2 After that, a transcript file that is added or grows triggers a rebuild of that session only, and the Free flight view updates without a restart.

**FR3 — How much history** [Q2: A]
- FR3.1 The first scan covers every transcript available for this project, whatever its age. The journal's existing retention and 5 MB cap still apply to what is written.

**FR4 — No double counting**
- FR4.1 A session already journaled by the hooks is never rebuilt.
- FR4.2 A transcript that grew after it was rebuilt is rebuilt again on the next pass; an unchanged one is skipped.

**FR5 — Changed or unreadable transcripts** [Q3: A]
- FR5.1 A rebuilt session is replaced only after the new transcript has been read and checked in full.
- FR5.2 If a transcript cannot be read or parsed, the last good rebuilt session stays, and the view shows an error for that session (through `t()`).

**FR6 — Classification and display**
- FR6.1 Rebuilt sessions go through `classifyTurns` (US-1502), so framework turns are not shown as free.
- FR6.2 Rebuilt sessions show a "rebuilt" mark in the Free flight list and in the session detail.

**FR7 — opencode** [Q4: B]
- FR7.1 A spike checks whether opencode's local history (`opencode.db`) gives usable turns and tool calls for sessions run outside the app. Its result is written in the story before the build of FR7.2.
- FR7.2 If usable, opencode sessions are rebuilt the same way as FR1–FR6. If not, opencode sessions outside the app show as not available, with the reason.
- FR7.3 Any other harness shows as not available, with the reason.

## Non-functional requirements

- **NFR1 — Privacy boundary.** Only transcripts in this project's own transcript folder are read; a transcript of another project is never opened (as US-0215 requires). Tested with a fixture outside the folder.
- **NFR2 — No UI freeze.** The scan runs off the renderer's main thread; opening a project with 500 transcripts does not block the window (no frame over the app's perf budget from US-0428/US-0429 caused by the scan).
- **NFR3 — Incremental work.** A rescan of unchanged transcripts reads no transcript contents (size and modified time decide), so a second pass over 500 transcripts finishes in under 1 s.
- **NFR4 — Tests and text.** Tests in `tests/main/journalBackfill.test.js` with transcript fixtures, TDD, 80% line coverage held. Every user-facing text through `t()` in Swedish and English, in the LCARS look.

## Constraints

- Builds on `src/main/journal.js` (US-1501) and its line format; no new dependencies.
- Transcripts stay the source of truth: nothing is written in `aidlc/`.

## Assumptions

- [assumption] A Claude Code transcript's session id equals the hooks' `session_id`, so FR4.1 can match by id (the US-1502 spike confirmed this).
- [assumption] The journal's sharing setting (git-ignored by default) applies to rebuilt files too.

## Out of scope

- Rebuilding sessions from other machines (transcripts are machine-local).
- Promoting a free session to an intent (US-1506) and journal spans for the waterfall (US-1505).
- A manual "rebuild" button (Q1 chose automatic only).

## Open questions

None.
