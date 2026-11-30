# Code Summary: US-0309 intent spans

## What changed

- `src/main/parsers/spans.js`: `buildSpans` adds `gate`, `question` and `park` spans, sums gate time into the stage's `gateWaitMs`, and opens a new stage attempt (`attempt: 2`, ...) on a redo or a backward `STAGE_JUMPED`. Open spans end at the last event and keep `open: true`. `timeShare(span, spans)` returns `working`, `waiting` and `parked` parts that add up to the span. `stateAt` over spans takes every attempt into account, and an open span counts as in progress. Blocks without a timestamp take the previous (or first real) time.
- `tests/main/spans.test.js`: 21 tests (4 old, 17 new).
- `tests/fixtures/audit/spans/`: 10 new fixtures (stage, gate, question-id, question-no-id, park, jump, redo, overlap, unfinished, two-shards/a+b).
- Docs: US-0309 set to ✅ Done, for v0.3.37 in the epic-03 story and status line, `docs/FEATURES.md` and `docs/releases/0.3.37.md`.

## Results

- Red then green at each step: 8 failed (wait spans), 2 failed (attempts), 3 failed (timeShare), 2 failed (stateAt over spans, untimed blocks). Then all green.
- `spans`, `workingAgents` and `Waterfall` tests: 38 passed.
- `spans.js` coverage: 95.67% lines. ESLint and Prettier are clean.

## Deviations from the plan

- Step 13: v0.3.36 was already released, so the Progress row is in `docs/releases/0.3.37.md`, not `0.3.36.md`.
- Step 3: the spec-kit shard (23,647 lines) and its `aidlc-state.md` are not copied into `spec-kit/`. The tests read them in place from `aidlc/spaces/default/intents/261119-spec-kit-framework/`, where both are committed.
