# Requirements: US-1505 Journal spans for free sessions

## Intent analysis

A free flight session today shows a list of turns, files and commits. An intent shows a waterfall, a graph and Replay. The developer wants to see a free session the same way: where the time went (agent working, tools, waiting for permission), which subagents ran, and a replay with the commits. The journal (US-1501) already holds turn edges, tool start and end, subagent start and end, and permission waits. This story turns those lines into spans and shows them. Source: the story's acceptance criteria [desc] and the answers in `requirements-analysis-questions.md` [Q1]–[Q7].

Type: enhancement, several components (main reader, pure span builder, one data call, three renderer views). Complexity: Large, delivered as one story and one pull request [Q7].

## Functional requirements

**FR1 Span builder.** A pure function `buildJournalSpans(lines, nowMs)` (no file system, like `spans.js`) turns one session's journal lines into spans of the same shape as `buildSpans` (`{kind, name, startMs, endMs, open, ...}`).
- FR1.1 New kinds: `turn` (prompt to stop, idle or error), `tool` (`toolStart` to `toolEnd`, paired by `toolId`) and `wait-permission`. Subagents become `agent` spans (`agentStart` to `agentEnd`, by `agentId`), with the agent type.
- FR1.2 Given the fixture with two turns, one subagent and one permission wait, it returns exactly the fixture's expected spans.
- FR1.3 Merging: consecutive calls of the same tool by the same agent within one turn, each shorter than 500 ms, become one `tool` span with a `count`. A call of another tool, by another agent, of 500 ms or longer, or in the next turn starts a new span. Given 300 consecutive `Read` calls under 500 ms, the result is one span with `count: 300`.
- FR1.4 Open spans: a turn, tool, subagent or wait that has not ended is `open: true` with `endMs = nowMs` while the session runs, and the last line's time once it does not. Given a running session, its last turn is open and grows.
- FR1.5 A `tool` or `agent` with no matching start, or a `toolEnd` before its start, is skipped and counted, never thrown. A malformed line is skipped; the other lines still give spans. Spans are ordered by start time, then by line order.

**FR2 Permission waits.** [Q2]
- FR2.1 The journal's permission line carries the tool's `toolId` (added in the adapter for Claude and opencode, where the hook gives it).
- FR2.2 A wait ends at the next line from the same agent (usually that tool's `toolEnd`; if denied, the turn's end). It never ends after the tool's own end, and a wait with no later line stays open as in FR1.4.

**FR3 Session data.** A new data call returns one free session's spans and commits, read in full from its journal (the list reader keeps only summaries). It reads only that session's file and uses the last good value when the file is half written.

**FR4 Timeline tab.** The Free flight detail gets one Timeline tab, for recorded and rebuilt sessions, holding the waterfall, then the subagent graph, then Replay. [Q1]
- FR4.1 Waterfall: turns, agents and tools on one time axis, permission waits marked on their tool row; the readout gives agent time and waiting time. A merged bar shows the tool and the count (for example "Read ×300") and its readout the total time; it does not expand. [Q6]
- FR4.2 Graph: a tree in the LCARS look, the main agent on top and each subagent below it, with type, status (running or done) and time. A subagent that starts while the session runs appears without a reload. A session with no subagents shows no graph. [Q5]
- FR4.3 Replay plays the session's spans, with each commit as a marker on the scrubber at its commit time from git (`%ct`). [Q4]
- FR4.4 A rebuilt session shows what it has, with a note that permission waits and commits on the timeline are not known for a rebuilt session. [Q3]
- FR4.5 An empty journal shows "no activity recorded", distinct from a failed read, which says the journal could not be read.

## Non-functional requirements

- **NFR1 Tests.** Span tests extend `tests/main/spans.test.js` with journal fixtures; each FR1 and FR2 rule has its own test. Coverage stays at or above 80%.
- **NFR2 Text and look.** Every new text goes through `t()` with keys in `sv.json` and `en.json`; the views use the existing LCARS components and palette, no new colours.
- **NFR3 Size.** A session of 5 MB (the journal cap) builds its spans in under 500 ms on the development machine, and the waterfall stays responsive with 2,000 bars after merging.
- **NFR4 Privacy.** No prompt, tool input or message text reaches the spans or the views; only the journal's whitelisted fields are used.

## Constraints

- Electron, React, vitest; TDD; ESLint and Prettier in CI.
- The intent views (`Waterfall.jsx`, `Replay.jsx`) are extended, not forked, and keep working for intents unchanged.

## Assumptions

- [assumption] A rebuilt session's tool lines inside a subagent carry no agent; they show on the main agent's rows. Improving the rebuild is out of scope [Q3].
- [assumption] Only the sessions the Free flight list shows (all turns free) get the Timeline tab; mixed sessions are already shown by their intent.
- [assumption] Times come from each line's `atMs`; no clock correction.

## Out of scope

- An explicit "permission answered" event in the journal [Q2].
- Expanding a merged bar [Q6].
- Changes to the intent graph (`BoltDag`).

## Open questions

None.
