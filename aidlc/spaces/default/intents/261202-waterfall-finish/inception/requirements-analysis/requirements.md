# Requirements: US-0310 Waterfall, finish what v0.3.35 left out

## Intent analysis
The developer wants the Waterfall tab to answer "where did this intent's time go, and how much was waiting for me". v0.3.35 shipped only the tab and stage bars. US-0309 (released v0.3.38) now gives `buildSpans` gate, question and park spans, stage attempts with `gateWaitMs`, and `timeShare`. US-0065 fixed the cost track. This story wires those into the view and adds what is still missing. Source: `docs/features/epic-03-audit-timeline.md`, US-0310 and US-0305.

## Functional requirements
- **FR1 Phase bars.** `buildSpans` emits one `phase` span per phase, from the first to the last event carrying that `Phase` field. The Waterfall draws phase, stage, unit and agent rows on one time axis, one bar per span, phases first. Gate, question and park spans are not rows of their own.
- **FR2 Gate wait.** A stage whose gates add up to 12 min shows a 12 min hatched segment inside its bar, placed where the gate actually was, and its panel reads `Waiting for approval 12 min`.
  - **FR2.1** The hatch colour comes from the LCARS theme (a CSS variable), not a fixed `coral`.
- **FR3 Header readout.** The header shows working, waiting and parked shares from `timeShare(intentSpan, spans)`; waiting leaves parked time out. No fixed `0%`.
- **FR4 Folded pauses.** On a complete intent, every gap longer than 30 min with no span running is folded on the axis to a short marker labelled with its length. One toggle shows all pauses at full width and folds them again.
- **FR5 Event click.** Clicking (or pressing Enter on) a bar opens the Timeline tab with that span's starting event expanded and scrolled into view.
- **FR6 Live growth.** For an intent in flight, open bars grow with the clock and stop at the completing event; the clock stops when the intent is finished.
  - **FR6.1** A stage with two attempts (redo or backward jump) shows two rows labelled with their attempt number, and a jump marker at the second attempt's start.
- **FR7 Access.** Each bar is focusable and has an accessible name (name, kind, length, waiting time). The hatch is never the only signal: the wait is in the panel text and the accessible name. Every text goes through `t()` in Swedish and English.

## Non-functional requirements
- **NFR1** Drawn with the installed `@visx/*` packages, in the LCARS look; no new dependency.
- **NFR2** Live growth respects `prefers-reduced-motion` (no width transition) and redraws at most once a second.
- **NFR3** TDD: a failing test first for each FR; 80% line coverage holds; ESLint and Prettier clean.

## Constraints
Renderer and `src/main/parsers/spans.js` only; the span model from US-0309 is extended, not replaced. LCARS UI rule applies.

## Assumptions
- **A1** Phase spans come from the `Phase` field already present on audit events (checked: every phase has events carrying it).
- **A2** The cost-track criterion of US-0305 is met by US-0065 and is not redone here; only a regression test is kept.
- **A3** Timeline gets an optional `focusKey` prop for FR5; it keeps owning its own expanded rows.
- **A4** One toggle for all pauses (as today), not one per pause.

## Out of scope
The cost track itself (US-0065), the live graph and lenses (US-0306, US-0307), replay (US-0308).

## Open questions
None.
