# Decisions: v0.4.9 fixes

## ADR-001: Keep per-turn facts in free-session index version 4

- **Context**: Membership, commits and cost must be judged per turn (FR1.1, FR1.2, FR1.7), but the index keeps changed paths and heads per session. Opening Free flight must stay inside the US-0430 budget (NFR1). [Q1]
- **Decision**: The index moves to version 4 and keeps, per turn, the changed paths, head before and after, kind and writesProject. An older index is rebuilt once (NFR2).
- **Consequences**: + The list reads only the index; commit attribution per turn becomes possible. − A larger index file and a one-time rebuild on first open.
- **Alternatives Rejected**: Re-read journals on every list (breaks NFR1). Keep facts per run of free turns (smaller, but runs must be re-split whenever a turn's kind changes).

## ADR-002: Drop the clone-wide audit-shard rule

- **Context**: The shard grows for any AI-DLC tab or hook in the clone, so free turns are marked AI-DLC (FR1.3). [Q2]
- **Decision**: Remove `byShard`. A turn's kind comes only from its own command, its own audit rows, or the framework run it carries forward in (FR1.4), which never reaches back to earlier turns.
- **Consequences**: + Kinds follow the session's own evidence. − An AI-DLC turn with no command and no own audit row in reach would read as free; the forward carry from its `/aidlc` command covers the normal case.
- **Alternatives Rejected**: Count only shard rows naming this session (shard rows do not reliably carry the session id; adds a parse for a weaker signal).

## ADR-003: Decide shell writes at write time from a known list

- **Context**: FR1.1 counts shell commands that change the project, but the journal may not hold command text (NFR3). [Q3]
- **Decision**: When a shell call is journalled, match it against a known write list (package installs, migrations, git commands that write, redirection into a project path) and keep only the `writesProject` flag. A head change between turns also counts. Rebuilt sessions use the same list.
- **Consequences**: + Privacy kept; one small, testable rule. − A write command missing from the list is not counted until added (marked `ponytail:` with the list as its ceiling).
- **Alternatives Rejected**: Git change only (misses installs and generated files under ignored paths, needs a status run per turn). Both signals (extra git status cost for little gain).

## ADR-004: Reuse the intent row and a shared detail shell

- **Context**: Free flight copies `IntentRow` by classes and has its own panel without the arm (FR2.1 to FR2.3).
- **Decision**: Export `IntentRow`; cut a `DetailShell` (frame, header, arm, tab bar) out of `IntentDetail`, used by both views with their own tab lists.
- **Consequences**: + One look, drift impossible; `FreeRow`/`FreePanel` markup deleted. − `IntentDetail` is refactored; its tests must stay green unchanged.
- **Alternatives Rejected**: Keep the look-alikes and match styles (the cause of US-0099).

## ADR-005: The main process adds free-session touches to the ring feed

- **Context**: FR3.5: the ring must show files free sessions touched, rebuilt ones included; today it holds only live hook touches. [Q4]
- **Decision**: `pulse:list` adds the touched files from the free-session index under "All project activity".
- **Consequences**: + One source of truth with Free flight; no new renderer fetch. − `pulse:list` gains a read of the index (cached).
- **Alternatives Rejected**: The view fetches the Free flight list and merges in the renderer (two sources, more renderer work on a view already near its memory budget).
