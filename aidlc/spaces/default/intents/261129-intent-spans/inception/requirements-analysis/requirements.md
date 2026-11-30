# Requirements: US-0304 Intent spans

## Intent analysis

Build one pure module that turns an intent's audit events into spans (intent, stage, unit, agent) with start/end times, plus a `stateAt(t)` that says what the intent looked like at any moment. Every later time-based view (waterfall, live graph, lenses, replay) builds on this single reading. Nothing visible ships in this story.

## Functional requirements

- **FR1**: `buildSpans` in `src/main/parsers/spans.js` turns an intent's audit events into spans.
- **FR1.1**: Each span carries its kind (intent, stage, unit, agent), start and end times.
- **FR1.2**: `timeShare` gives parts that add up to the span's length, to the millisecond, including gate waits and question waits.
- **FR1.3**: `stateAt(t)` returns each stage's status at time `t`, matching the parsed `aidlc-state.md`.
- **FR2**: `workingAgents` is rewritten on top of `buildSpans`; its existing tests pass unchanged.
- **FR3**: `loadIntentDetail` adds `detail.spans`.
- **FR4**: Unknown events and blocks without a timestamp never throw.
- **FR5**: Fixtures under `tests/fixtures/audit/spans/` cover stage, gate wait, questions with and without `Question Id`, park, backward and redo jumps, overlapping and unfinished dispatches, two interleaved shards.

## Non-functional requirements

- **NFR1**: The module has no `fs` or Electron imports (pure).
- **NFR2**: At least 90% line coverage.
- **NFR3**: `buildSpans` runs in under 50 ms on the 23,647-line audit shard of `261119-spec-kit-framework`.
- **NFR4**: At least 80% line coverage (project floor).

## Constraints

- Pure module; no side effects.
- Existing `workingAgents` tests must pass unchanged.

## Assumptions

- Audit events follow the established shard format (timestamped entries with event type and details).
- The audit shard of `261119-spec-kit-framework` is available as a fixture.

## Out of scope

- Visible UI (waterfall, live graph, lenses, replay) — separate stories US-0305–US-0308.
- Performance optimization beyond the 50 ms target.

## Open questions

- None.
