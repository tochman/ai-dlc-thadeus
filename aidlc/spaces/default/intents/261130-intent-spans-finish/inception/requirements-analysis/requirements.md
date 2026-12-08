# Requirements: US-0309 Intent spans, finish what v0.3.35 left out

## Intent analysis

v0.3.35 shipped part of US-0304: `buildSpans` gives intent, stage, unit and agent spans, `workingAgents` runs on it and `detail.spans` is set. The Waterfall (US-0310), live graph (US-0306) and lenses (US-0307) need the rest: wait and park spans, a split of each span's time, and proof that the module reads real logs correctly and fast. The acceptance criteria of US-0304 apply unchanged. Nothing visible ships in this story.

## Functional requirements

- **FR1** `buildSpans` (`src/main/parsers/spans.js`) returns wait and park spans.
  - **FR1.1** Gate wait: a `gate` span from `STAGE_AWAITING_APPROVAL` to the next `GATE_APPROVED`, `GATE_REJECTED` or `STAGE_COMPLETED` of that stage. Each stage span carries `gateWaitMs`, the sum of its gate spans.
  - **FR1.2** Question: a `question` span from `QUESTION_ASKED` (or `QUESTION_SHOWN`) to its `QUESTION_ANSWERED` / `QUESTION_REPLIED`, paired by `Question Id` when present, otherwise to the next answer in the same stage.
  - **FR1.3** Park: a `park` span from `WORKFLOW_PARKED` to the next `WORKFLOW_UNPARKED`.
  - **FR1.4** A `STAGE_JUMPED` back to an earlier stage, or a redo, opens a new attempt span for that stage (`attempt` counts from 1); the earlier attempt keeps its own times.
  - **FR1.5** A span still open at the last event ends at the last event and keeps `open: true`.
- **FR2** Fixtures under `tests/fixtures/audit/spans/`, one per case, each with its expected spans: stage, gate wait, questions with and without `Question Id`, park, backward jump, redo, overlapping dispatches, an unfinished dispatch, and two interleaved shards. `buildSpans` returns exactly the expected spans for each.
- **FR3** `timeShare(span, spans)` returns the parts `working`, `waiting` (gate and question time) and `parked`, which add up to the span's length to the millisecond. Overlapping waits count once; park time is not counted as waiting.
- **FR4** `stateAt(events, t)` with `t` = the last event gives, for each stage, the status that the intent's `aidlc-state.md` records. Checked on at least one fixture intent with its state file.

## Non-functional requirements

- **NFR1** On a copy of the `261119-spec-kit-framework` audit shard (23,647 lines, about 950 KB) as a fixture, `buildSpans` runs in under 50 ms.
- **NFR2** Unknown events and blocks without a timestamp never throw.
- **NFR3** The module stays pure: no `fs` or Electron imports.
- **NFR4** `spans.js` has at least 90% line coverage (79.66% today).
- **NFR5** Existing tests stay green, including the `workingAgents` tests unchanged and the Waterfall tests.

## Constraints

- TDD: a failing test first for each behaviour. Targeted vitest runs; ESLint and Prettier pass.
- Plain JavaScript, no new dependency. Event names are those the audit log uses today.
- Its own branch `feat/US-0309` and squash-merged pull request into `main`.

## Assumptions

- The large shard is committed as a fixture as the story asks; 950 KB is acceptable in the repo. [assumption: the story names it as a fixture]
- `gateWaitMs` already feeds the Waterfall hatch, so no renderer change is needed here; the Waterfall's use of the new fields is US-0310. [assumption]

## Out of scope

- Any UI change (Waterfall, unit graph, lenses: US-0310, US-0306, US-0307).
- Rewriting `questions.js`, `sessionHandoff.js` or `tokenHistory.js` on top of spans.

## Open questions

None.
