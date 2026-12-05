# Requirements: US-0081, Free flight reads only the journal lines it has not read yet

## Intent analysis

Opening Free flight reads every `.thadeus/journal/*.jsonl` whole and parses every line, each time the list loads. In this repository that is 27 files and 96 MB. At every turn end, `lastTurnFree` reads the whole journal of that session, up to 5 MB, to classify one turn. Journal files are only ever appended to. The aim is that the app reads each byte once and keeps only what the list needs. Code: `src/main/freeSessions.js` (`readJournals`, `lastTurnFree`, `listFreeSessions`), the journal writer in `src/main/journal.js`, and the IPC in `src/main/ipc.js`.

Type: performance fix, behaviour unchanged. Scope: main process only. Complexity: medium.

## Functional requirements

**FR1: Read only what is new**
- FR1.1: Main remembers each journal file's size and identity (inode and modification time) after reading it. When the list loads again and a file has not changed, its content is not read.
- FR1.2: When a file has grown, only the bytes after the remembered size are read and parsed. A partial last line, with no newline yet, is kept back until it is complete.
- FR1.3: When a file is smaller than before, or was replaced (another inode), it is read whole again. A file that is gone is dropped.

**FR2: A summary, not the lines**
- FR2.1: Main keeps per session only what the list and the turn classification need. Large text that no rule or list field reads, such as tool output, is not kept.
- FR2.2: The list shows the same sessions, titles, costs, turns, turn kinds, files and commits as before. The existing free flight tests pass unchanged.
- FR2.3: A broken line is still skipped with a log line, as today.

**FR3: A saved index survives restarts** [Q1]
- FR3.1: The per-file sizes, identities and session summaries are saved to an index file. After a restart, the first open reads only bytes added since the index was written.
- FR3.2: The index lives in the app's own user data folder, one file per project. It is not stored in the repository. Reason: `.thadeus/` is committed, and the journal folder is committed when journal sharing is on (US-1501 FR7), so an index there would show up as a change in git on every turn.
- FR3.3: A missing, broken or older-version index is ignored. That project's journal is then read whole once and the index is written again. A broken index never breaks the list.
- FR3.4: The index is written after a load that read something new, atomically (`writeAtomic`), never once per line.

**FR4: Summaries stay in memory** [Q2]
- FR4.1: The in-memory summaries of a project stay until the app quits, including after the project is closed, so reopening is instant.

**FR5: The last turn without a file read**
- FR5.1: At a turn end, `lastTurnFree` answers from the journal writer's own record of the session's current turn, with no file read.
- FR5.2: When the writer has no record of the session (for example, the app restarted since the turn began), it reads at most the last 256 KB of that session's file.

## Non-functional requirements

- NFR1: A second load with no journal change reads no journal file content. This is tested with a file system stand-in that counts reads.
- NFR2: With the US-0080 fixture, opening Free flight raises main-process memory by less than 50 MB, measured with `npm run perf` (`memoryViewFreeflightMain` minus `memoryStartMain`). The current baseline is 212.5 − 147.4 = 65 MB.
- NFR3: TDD with vitest in the `main` project. Each FR has a failing test first. The existing `tests/main/freeSessions.test.js` tests pass unchanged, including the timing test (200 sessions within 500 ms).
- NFR4: No new dependency.

## Constraints

- The journal writer's line format (US-1501) and `classifyTurns` (`src/shared/turnKind.js`) do not change.
- Code style follows `team.md`. Header comments name `US-0081` with the FR IDs.

## Assumptions

- Classification still runs on every load from the kept summaries, because `auditTurns`, the active intent and the active feature change over time. It is cheap on the compact form.
- The index holds summaries, not lines, so its size stays well under the journal's: it is not expected to exceed a few MB for this repository.
- A journal file appended to by another clone (with sharing on, after a pull) is handled by FR1.3 when git rewrites the file.

## Out of scope

- Reading `opencode.db` incrementally (the `ponytail` note in `agentEvents.js`). That is a separate story.
- Changing the journal's retention or format.

## Open questions

None.
