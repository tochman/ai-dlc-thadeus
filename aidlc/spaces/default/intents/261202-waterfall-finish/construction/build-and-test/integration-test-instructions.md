# Integration Test Instructions: US-0310

Two boundaries carry this story. Both are covered by unit tests in jsdom, not in a real browser or the built app.

| Boundary | What crosses it | Covered by |
|---|---|---|
| `buildSpans` → `Waterfall` | phase, stage, unit, agent, gate, question and park spans, each with `eventKey`; attempt numbers | `tests/main/spans.test.js`, `tests/renderer/Waterfall.test.jsx` |
| `Waterfall` → `IntentDetail` → `Timeline` | `onEventClick(eventKey)` sets `focusKey`; `Timeline` opens the row, clears a hiding filter, scrolls it into view | `tests/renderer/Waterfall.test.jsx`, `tests/renderer/Timeline.test.jsx` |

Manual check in the running app (not done in this stage): click a bar and see the Timeline open at its event; watch a live intent's open bar grow once a second.
