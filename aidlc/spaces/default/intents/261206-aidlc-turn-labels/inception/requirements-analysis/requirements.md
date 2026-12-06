# Requirements: US-1508 Label every AI-DLC turn as AI-DLC

## Intent analysis

Free flight and the free token log must show only work done outside a framework. Today a turn counts as AI-DLC only when it starts with `/aidlc`, grows this clone's audit shard, or answers a question asked just before. The audit rule never fires because nothing gathers the audit turns, a plain reply ("go", "approve") counts as free, and so do turns before the work exists or after it finishes. Source: the story in `docs/features/epic-15-free-flight.md` [desc], answers Q1–Q3 [Q1] [Q2] [Q3].

## Functional requirements

**FR1: Audit turns reach the classifier** [desc] [Q1]
- FR1.1: `turnContext` (`src/main/ipc.js`) passes `auditTurns`: every `HUMAN_TURN` and `HOST_TURN` with a `Session` from the audit files of every piece of work in the active space, each as `{session, atMs, intent}`.
- FR1.2: The audit turns are kept in memory per file; a file is read again only when its size or modification time changed. A missing or unreadable file gives no turns and no error.
- FR1.3: Given a turn in whose time window the audit records a human turn of the same session, then the turn is AI-DLC with that intent (the existing `audit` rule).

**FR2: A session that ran a framework command stays framework** [desc] [Q2]
- FR2.1: Given a turn without a decision from the earlier rules, in a session where `/aidlc` or a `/speckit-` command ran, then the turn gets that framework's kind, with a new rule `session`.
- FR2.2: A turn takes the kind of the nearest framework command before it; a turn before the first command takes the first command's kind. This covers plain replies, turns after the work finished, and turns before the work was created.
- FR2.3: The tooltip names the `session` rule in Swedish and English (`sv.json`, `en.json`).

**FR3: Sessions without framework work stay free** [desc]
- FR3.1: Given a session with no framework command, no audit turns and no shard growth, then every turn stays free.

**FR4: The turn end uses the same rules** [Q3]
- FR4.1: `lastTurnFree` receives the audit turns, so the free token log is credited only when the last turn is free under FR1–FR3. The `ponytail:` shortcut at the turn end in `src/main/ipc.js` is removed.
- FR4.2: Tokens credited before a later framework command are not moved back.

## Non-functional requirements

- NFR1: After the first read, gathering audit turns for a list or a turn end rereads only changed files; classifying stays a pure function in `src/shared/turnKind.js`.
- NFR2: Tests in `tests/main/turnKind.test.js` and `tests/main/freeSessions.test.js` cover FR1.3, FR2.1, FR2.2 (plain reply, after the work, before the command) and FR3.1; written test first.

## Constraints

- No change to the journal format or to what US-1507 hides. LCARS look and `t()` for the one new text. 80% coverage holds.

## Assumptions

- [assumption] `HOST_TURN` counts like `HUMAN_TURN`, as `turnKind.js` already documents.
- [assumption] The space is the one the project watches; other spaces are not read.

## Out of scope

- Moving tokens already in the free log. Re-labelling the journal files on disk.

## Open questions

None.
