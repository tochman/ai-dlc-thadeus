# Requirements: US-1510 Keep incidental activity out of Free flight

## Intent

Free flight lists work done outside AI-DLC and Spec Kit. Today the list keeps a session only when every one of its turns is `free` (`src/main/freeSessions.js:429-432`), which already hides a session that belongs to an intent or a feature; nothing decides whether a free session was meaningful project work, so incidental sessions sit in the list beside real ones. This story adds that decision — a session stays only when it changed a project file or made a commit — and leaves the journal, and with it Activity, cost and history, untouched.

Source: US-1510 in `docs/features/epic-15-free-flight.md` [desc], answers Q1–Q6 in `requirements-analysis-questions.md`.

## Functional requirements

**FR1 Exclusion by ownership** (story AC1)
- FR1.1 A session with any turn of kind `aidlc` or `speckit` is excluded as a whole; the existing all-free rule is that exclusion and stays as it is.
- FR1.2 Exclusion is per session, never per turn: a `free` turn inside such a session never appears on its own.
- FR1.3 A session with `promotedTo` set belongs to the intent or feature it was promoted to, and leaves the list.

**FR2 Qualification: meaningful project work** (story AC2, AC3)
- FR2.1 A session whose turns are all `free` stays in the list when it changed at least one project file, or made at least one commit, in the session's head range. [Q1 A, Q6 A]
- FR2.2 A project file is a file inside the project root, except the app's own record and log folders (`aidlc/`, `.thadeus/`) and build or dependency output (`node_modules/`, `out/`, `dist/`, `coverage/`). [Q2 A]
- FR2.3 Activity outside the project root qualifies nothing: a session that only wrote files elsewhere, and made no commit, leaves the list. [Q2 A]
- FR2.4 Tool calls alone never qualify a session. Investigation that changes no project file and makes no commit is incidental. [Q1 A, Q6 A]
- FR2.5 The rule is binary and fixed in code: no threshold, no tuning number and no setting. [Q5 A, Q6 A]

**FR3 The list** (story AC3)
- FR3.1 A session that does not qualify is left out of the list `freeflight:list` returns, with no placeholder row. [Q3 B]
- FR3.2 Nothing else changes in what a row shows, and the list's total follows from the sessions that are listed.
- FR3.3 The app says nothing about a session it left out: no count, no mark and no text. [Q3 B]

**FR4 The journal and the other views** (story AC4)
- FR4.1 Journal writing is unchanged, and a session left out of the list is still in the journal for Activity, cost and history.
- FR4.2 A session's timeline still answers when asked for by key, whether or not the session is listed.

**FR5 The weekly share** [Q4 B]
- FR5.1 The share keeps today's all-free rule. It does not use FR2, so list and share may describe different sessions; this story accepts that.

## Non-functional requirements

- **NFR1 Testable criteria** (story AC5): the qualification is a pure predicate in its own module, tested like `turnKind.js`, with a case for every rule above.
- **NFR2 No new private data** (story AC5): the predicate reads only what the session summary and the journal already hold. No prompt text, tool input or message text is read or stored, and the journal format, its 5 MB cap and its 90-day prune are unchanged.
- **NFR3 No extra parsing**: the list is built from fields the session summary already computes (changed paths, commits, turn kinds). A new summary field is allowed only with `INDEX_VERSION` raised from 3, so the session index and `freeShareCache.js` stay in step.
- **NFR4 Delivery**: TDD, the existing suite green, 80% line coverage kept (team rules).

## Constraints

- Express plan, Minimal depth, Minimal test strategy; no design stage between these requirements and Code Generation.
- The journal is the privacy boundary and the only record; this story changes neither.
- A session dropped from the list changes a total Free flight defines over what it lists; that is accepted.

## Assumptions

- A session's commits are the ones its summary already computes for the head range.
- "Project root" is the project folder THADEUS reads, the same one the git helpers run in.
- Sessions with no commits and no project file changes include ordinary desk work (a question, a rename refused, a read-only look), and it is intended that they leave the list.

## Out of scope

- Changing the journal, its fields, retention or privacy rules.
- Making the weekly share use the qualified set.
- Any setting, threshold or tuning number for the rule.
- New user-facing text, a hidden-session counter or an incidental mark.
- Changing the per-turn classifier in `src/shared/turnKind.js`.

## Open questions

None.
