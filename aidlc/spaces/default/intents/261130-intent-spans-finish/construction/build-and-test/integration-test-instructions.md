# Integration Test Instructions: US-0309

The key boundaries are where real audit records reach `buildSpans`, and where its spans reach the existing readers.

- **Real audit record → spans**: the `stateAt (US-0309 FR4)` and `performance (US-0309 NFR1)` tests read the committed `261119-spec-kit-framework` audit shard and state file in place. They check that each stage's status matches `aidlc-state.md`, and that the 23,647-line shard parses in under 50 ms.
- **Spans → existing readers**: `tests/main/workingAgents.test.js` (unchanged) and `tests/renderer/Waterfall.test.jsx` run against the extended span shape (NFR5).

Run: `npx vitest run tests/main/spans.test.js tests/main/workingAgents.test.js tests/renderer/Waterfall.test.jsx`

The Waterfall tests run in jsdom, so they are not evidence from a real browser.
