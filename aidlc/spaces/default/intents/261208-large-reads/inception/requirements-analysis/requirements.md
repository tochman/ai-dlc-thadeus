# Requirements: US-0216 See which large files the agents read again and again

## Intent

Show, in an intent's token view, which large files the main session read in full, how often, and roughly what those reads cost. The point is to measure first: the figures decide whether US-0217 (a guard against large full reads) is worth building. Nothing is changed to stop the reads in this story.

Source: US-0216 in `docs/features/epic-02-cost-and-models.md` [desc], answers Q1–Q5 in `requirements-analysis-questions.md`.

## Functional requirements

**FR1 Find the large full reads** (story AC1, AC2, AC3)
- FR1.1 The list is built from the `Read` tool calls in the intent's main session transcripts: the same sessions and stage windows US-0215 uses (`ledger.workflows['intent:<uuid>'].sessions`, `src/main/tokenHistory.js`).
- FR1.2 A read is a full read only when the call has neither `offset` nor `limit`. Reads that have either are not counted.
- FR1.3 A file's line count and byte size come from the read's result in the transcript, so a file changed or deleted since then still counts as it was read [Q4]. A file is listed when its line count is above 350.
- FR1.4 The threshold is fixed at 350 lines in code; no setting (that is US-0217).
- FR1.5 Reads of the same file are grouped by its absolute path. The path is shown relative to the project root when it is inside it, otherwise in full.

**FR2 Show the list** (story AC1, AC4)
- FR2.1 Each row shows the file, the number of full reads, and the estimated tokens: the file's size in bytes ÷ 4, times the number of full reads.
- FR2.2 Rows are sorted by estimated tokens, largest first.
- FR2.3 One sentence says the tokens are an estimate from the file's size, and one sentence says only the main session's reads are counted, not subagents' [Q3].
- FR2.4 The list shows 20 rows per page, with LCARS buttons for the previous and next page and the page number ("page 2 of 5") [Q2].
- FR2.5 The list is loaded only when the person opens its section in the token view, not when the view opens; the result is kept in memory for the intent while the app runs [Q1, Q2].

**FR3 Every intent** [Q1]
- FR3.1 The list works for live and finished intents alike, whether or not readings were recorded in `.thadeus/tokens/`.
- FR3.2 For a live intent, reopening the section reads the transcripts again, so new reads show up; a finished intent's list is read once.

**FR4 No transcripts or no large reads** (story AC5)
- FR4.1 When none of the intent's transcripts is on this machine, the list says so in one sentence and shows no rows.
- FR4.2 When transcripts exist but hold no full read above 350 lines, the list says so in one sentence. An empty list is never shown without one of these sentences.

**FR5 Look and text** (story AC7)
- FR5.1 Every text goes through `t()` with keys in `sv.json` and `en.json`, ICU placeholders for numbers.
- FR5.2 The section follows the LCARS look of the token view.

## Non-functional requirements

- **NFR1 Read-only** (story AC6): building the list reads transcripts only and writes nothing in `aidlc/` or `.thadeus/`.
- **NFR2 Safe paths:** transcripts are read only inside `~/.claude/projects`, with the same check US-0215 uses (`insideDir`). A transcript that cannot be read is skipped with a warning, never a crash.
- **NFR3 Responsive:** transcripts are read line by line in the main process, off the renderer; the token view stays usable while the list loads and shows that it is loading.
- **NFR4 Tests:** TDD, 80% line coverage kept (team rules).

## Constraints

- Builds on `src/main/tokenHistory.js` and its IPC; the token view is `src/renderer/TokenDetail.jsx`.
- Claude Code transcripts only; opencode is out of scope.

## Assumptions

- The page size is 20 rows; the person asked for pagination without a size [assumption].
- "Lazy loading" means the list is computed when its section opens, then paged in the view [assumption].
- A `Read` call's result in the transcript holds the text the agent got back, from which the lines and bytes are measured. When a result is missing (an interrupted call), the read is not counted [assumption].

## Out of scope

- Which agent made each read, and reads by subagents: dropped from this story [Q3, Q5]; later work together with subagent transcripts.
- A setting for the threshold (US-0217). Any guard that stops reads (US-0217).

## Open questions

None.
