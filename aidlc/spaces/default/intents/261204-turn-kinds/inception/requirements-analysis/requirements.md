# Requirements: US-1502 Turn kinds

Source: story US-1502 in `docs/features/epic-15-free-flight.md` (GitHub #108), the spike result written there, and the answers in `requirements-analysis-questions.md`. Builds on the session journal (US-1501).

## Functional requirements

**FR1 Classify every turn.** A pure function `classifyTurns(turns, context)` in `src/shared/turnKind.js` gives each journal turn a kind (`aidlc`, `speckit` or `free`), a reference (intent or feature, or none) and the rule that decided it. It runs when the journal is read; nothing new is stored in the journal for the kind (Q1).
- FR1.1 The rules are tried in this order, and the first that matches decides: command, audit session, shard growth, carry-over, free.
- FR1.2 The same input always gives the same output: no file, clock or network access inside the function.

**FR2 Command rule.** A turn whose prompt command is `/aidlc` (or starts with `/aidlc`) is `aidlc`. A turn whose command starts with `/speckit-` is `speckit`, with the active Spec Kit feature as its reference (Q4).
- FR2.1 Given three `/aidlc` turns and then two free prompts, the first three are `aidlc` with the active intent and the last two are `free`.
- FR2.2 Given a `/speckit-plan` turn in a project that follows AI-DLC, it is `speckit` with the active feature, not `aidlc`.

**FR3 Audit session rule.** A turn is `aidlc` when the AI-DLC audit log holds a `HUMAN_TURN` or `HOST_TURN` with the same `Session` as the journal's session id, timed inside that turn's window. Its reference is the intent whose audit holds the entry. (Spike: the ids match for Claude Code, and for opencode when AI-DLC's plugin wrote the entry.)

**FR4 Shard growth rule.** A turn is `aidlc` when this machine's audit shard grew between the turn's start and end (the opencode case, where the session id is often missing from the log). Its reference is the intent that owns the shard.
- FR4.1 The journal records the shard's size at each turn's start and end, as one more whitelisted field next to `git` (Q2). No shard, or an unreadable one, records nothing.

**FR5 Carry-over rule.** A turn with no command that follows an AI-DLC question (a `waiting` with reason `question` or `elicitation` in the previous turn, or a previous `aidlc` turn that ended asking) keeps the previous turn's kind and reference.

**FR6 Free rule.** Any turn no rule above matched is `free`, with no reference.

**FR7 Tooltip texts.** Each rule has a tooltip text that names it, in Swedish and English, as `t()` keys in `sv.json` and `en.json`. Showing the kind and tooltip is left to US-1503 (Q3).

## Non-functional requirements

- **NFR1 Privacy.** No prompt text is read or stored; only the command word, as US-1501 already allows.
- **NFR2 Cost.** Classifying a 5 MB journal with its audit turns takes under 100 ms on a developer laptop.
- **NFR3 Tests.** Each rule (FR2 to FR6) has its own test, written first; line coverage stays at or above 80%; ESLint and Prettier are clean.

## Out of scope

Any screen, badge or count (US-1503). Writing the kind into the journal. Classifying sessions from before US-1501.
