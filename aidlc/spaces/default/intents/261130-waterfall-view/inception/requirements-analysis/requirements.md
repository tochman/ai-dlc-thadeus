# Requirements: US-0305 Waterfall View

## Intent analysis

Build a Waterfall tab in the intent detail view that shows every stage, unit and agent span on one time axis, with waiting time marked inside each bar and a cost track underneath. The view reads from `detail.spans` (US-0304) and recorded token readings (US-0208). It is the first visual consumer of the spans module.

## Functional requirements

- **FR1**: A new "Waterfall" tab appears in the intent detail view, placed after "Units" and before "Cost" in the tab order.
- **FR1.1**: The tab renders phases, stages, units and agents on a single time axis, one bar per span from `detail.spans`.
- **FR1.2**: Each bar's width is proportional to the span's duration on the shared time axis.
- **FR2**: A stage that waited at its gate shows a hatched coral segment inside its bar, sized to the wait duration.
- **FR2.1**: The panel beside the waterfall states "Waiting for approval N min" for the selected stage's gate wait.
- **FR3**: The header readout shows the total intent duration and the waiting share (excluding parked time), matching `timeShare` for the whole intent.
- **FR4**: A cost track is drawn underneath the bars, cumulative over time, ending at the Cost tab's total within one cent.
- **FR4.1**: When no token readings exist for the intent, the cost track is hidden entirely.
- **FR5**: A pause longer than 30 minutes is folded (shown compactly with its length labeled) and a toggle expands it to full width.
- **FR5.1**: Pauses of 30 minutes or less are shown at their real length.
- **FR6**: Clicking an event in the waterfall panel switches to the Timeline tab with that row expanded and in view, identified by the event's stable key.
- **FR7**: An in-flight intent shows running bars that grow live as spans update.
- **FR7.1**: Running bars stop growing when the stage completes.
- **FR7.2**: Spans update via the file watcher's `project:changed` event (same mechanism as Timeline).
- **FR8**: A backward jump shows two attempt rows for the affected stage plus a jump marker.
- **FR9**: All text goes through `t()` in Swedish and English.
- **FR10**: The view follows the LCARS look (colors, borders, typography) and is keyboard and screen-reader accessible.
- **FR10.1**: Color is never the only signal — patterns (hatching) and labels accompany color.

## Non-functional requirements

- **NFR1**: Drawn with `@visx/*` packages already installed (`@visx/axis`, `@visx/group`, `@visx/responsive`, `@visx/scale`, `@visx/shape`, `@visx/tooltip`, `@visx/grid`).
- **NFR2**: Under `prefers-reduced-motion`, bars appear instantly at final width with no transition animation; live growth still works via instant width updates.
- **NFR3**: Empty state shows "No timeline data yet" with no spinner.
- **NFR4**: At least 80% line coverage (project floor).
- **NFR5**: Every text through `t()` in Swedish and English.

## Constraints

- Pure renderer component; no `fs` or Electron imports in the view logic.
- Reads only from `detail.spans` and `cost` props already available in IntentDetail.
- `@visx/*` packages already installed; no new dependencies.

## Assumptions

- `detail.spans` is available from US-0304 and added to `loadIntentDetail`.
- Token readings (US-0208) provide cost data per intent.
- The `spans.js` module provides `buildSpans`, `timeShare`, and `stateAt` functions.

## Out of scope

- Live graph (US-0306), timeline lenses (US-0307), bridge replay (US-0308).
- Recording replay to video.
- Moving the graph onto the plan designer's canvas (US-0906).
- Cost data reconstruction from transcripts (US-0215) — the view hides the track when no readings exist.

## Open questions

- None.