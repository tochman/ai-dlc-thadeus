# Code Summary: US-0310 Waterfall, finish what v0.3.35 left out

## What changed

- `src/main/parsers/spans.js`: `phase` spans from the `Phase` field; `eventKey` on every span (the key of the event that opened it); unit/agent loops folded into `openSpan`/`closeAt`.
- `src/renderer/Waterfall.jsx`: rows for phase, stage, unit and agent only, phases first; gate hatch at each gate's own time in `var(--waterfall-wait)`; header working/waiting/parked from `timeShare`; pauses over 30 min folded on a finished intent (`findGaps`, `foldedScale`) with an unfold toggle; bars grow live each second until `finished`; attempt rows and a jump marker; bars focusable with `aria-label`, Enter/Space or click calls `onEventClick(eventKey)`.
- `src/renderer/Timeline.jsx`: optional `focusKey` opens that event, clears filters that hide it, and scrolls it into view.
- `src/renderer/IntentDetail.jsx`: holds `focusKey`, passes `finished` and the bar click to the Waterfall.
- `src/renderer/theme.css`: `--waterfall-wait` in the LCARS palette. `sv.json`/`en.json`: new `intents.waterfall.*` keys.

## Tests

- `tests/main/spans.test.js`, `tests/renderer/Waterfall.test.jsx`, `tests/renderer/Timeline.test.jsx`: written first (Red recorded in the plan). Targeted runs: main 28/28, renderer 49/49. ESLint and Prettier clean.

## Left out

- No time axis while pauses are folded (`ponytail:` comment in `Waterfall.jsx`).
- US-0305's cost-track criterion belongs to US-0065 and is not re-checked here.
