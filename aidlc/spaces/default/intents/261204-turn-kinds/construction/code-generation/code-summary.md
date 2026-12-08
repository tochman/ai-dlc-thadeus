# Code Summary: US-1502 Turn kinds

## What was built

- `src/shared/turnKind.js` (new): `classifyTurns(lines, context)` marks every journal turn `aidlc`, `speckit` or `free`. It also returns the turn's reference and the rule that decided it. `TURN_RULES` lists the rules in the order they are tried: command, audit, shard, carry, free (FR1, FR1.1). The function is pure: it reads no files, clock or network (FR1.2).
  - Lines are grouped into turns in one pass, then the rule functions are tried in order (FR2–FR6).
  - The audit rule sorts this session's audit turns once and finds a match with a binary search, not a scan per turn. This keeps a 5 MB journal well under the 100 ms limit (NFR2).
- `src/main/journal.js`: `createJournal` takes a new optional `shardSize()`. Each turn edge stores the result as `shard` when it is a finite number. Null or an error stores nothing, and the line is still written (FR4.1).
- `src/main/ipc.js`: `journalOf` passes `auditShardSize(root)`. It reads the size of this clone's audit shard for the active intent, and gives null when there is no intent, no clone id or a failed `stat` (FR4).
- `src/shared/locales/{sv,en}.json`: five tooltip texts, `turnKind.rule.command|audit|shard|carry|free`. The command text takes a `{command}` ICU placeholder (FR7). Nothing shows them yet; that is US-1503.

## Tests (written first)

- `tests/main/turnKind.test.js` (new, 13 tests): at least one test per rule, the rule order, purity, empty input, and the NFR2 timing test.
- `tests/main/journal.test.js` (+3 tests): `shard` on both edges of a turn; no `shard` when the size is null or the call throws; no `shard` on lines between the edges.
- Result: `npx vitest run --project main tests/main/turnKind.test.js tests/main/journal.test.js tests/main/i18nKeys.test.js` passed 3 files and 33 tests. ESLint and Prettier are clean on the changed files.

## Notes

- NFR1: no prompt text is read. The journal gains only a byte size.
- Who builds `context` (the audit turns, active feature and shard intent) is left to US-1503, where the journal is read.
