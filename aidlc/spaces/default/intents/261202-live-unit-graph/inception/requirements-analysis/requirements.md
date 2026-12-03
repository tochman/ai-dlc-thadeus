# Requirements: US-0306 Live unit graph

## Intent analysis

The Units tab (`BoltDag.jsx`) draws the unit graph as static boxes with a status class. US-0306 makes it live: each node shows what it is doing now, edges show handoffs, rework is visible, a node opens its details, and large graphs can be navigated by mouse and keyboard. Source: `docs/features/epic-03-audit-timeline.md` US-0306 [desc]. Data comes from what the app already loads: `detail.graph.boltDag`, `detail.units`, `detail.spans` (US-0304) and the runtime graph's stage instances.

## Functional requirements

- **FR1 Node states**
  - FR1.1 A running unit's node breathes (CSS animation) and names its current stage and agent, from its open unit and agent spans.
  - FR1.2 A running unit's elapsed time advances live while the intent is live.
  - FR1.3 A unit waiting at its gate shows the coral attention frame.
  - FR1.4 Pending, done and failed nodes keep distinct looks; every state has a text label, not colour alone.
- **FR2 Edge pulse**
  - FR2.1 When a unit completes and a dependent unit starts, the edge between them pulses once.
  - FR2.2 Under `prefers-reduced-motion` the edge lights up without moving.
- **FR3 Rework**
  - FR3.1 A unit sent back (a backward `STAGE_JUMPED` while the unit is open) shows a back arrow with the count, e.g. `2`.
  - FR3.2 The arrow's tooltip names each jump (from stage, to stage, time).
- **FR4 Side panel**
  - FR4.1 Clicking a node (or Enter on it) opens a side panel with the unit's stages, artifacts, reviews and cost.
  - FR4.2 Clicking an artifact in the panel opens it in the existing reader.
  - FR4.3 The panel closes with a close button and Escape.
- **FR5 Navigation and access**
  - FR5.1 Pan (drag) and zoom (wheel and buttons), plus a Fit button that fits the graph to the view.
  - FR5.2 A minimap shows the whole graph and the visible area when the graph is larger than the view.
  - FR5.3 Nodes are focusable, with an `aria-label` naming unit, state, stage and agent.
  - FR5.4 Arrow keys move focus along edges: right to a dependent, left to a dependency, up and down within a column.
- **FR6 Form**
  - FR6.1 `BoltDag.jsx` keeps its hand-built SVG.
  - FR6.2 All new text goes through `t()` with keys in `sv.json` and `en.json`; the look follows LCARS.

## Non-functional requirements

- **NFR1** No new dependency; `package.json` unchanged.
- **NFR2** Animations respect reduced motion; the live clock redraws at most once a second.
- **NFR3** Tests for every node state, the edge pulse, reduced motion, rework, the panel and keyboard focus; line coverage stays at or above 80%; ESLint and Prettier clean.

## Constraints

- TDD: a failing test before each behaviour. Renderer tests in jsdom.
- Hand-built SVG kept (FR6.1); no graph library.

## Assumptions

- A1 [assumption] Cost per unit comes from the intent's token log, summed over the unit's open time windows; parallel units in the same window share it evenly, marked as an estimate (the same rule as `rework.js`).
- A2 [assumption] "Waiting at its gate" means the unit's stage has an open gate span.
- A3 [assumption] The minimap shows when the graph's width or height exceeds the visible area.
- A4 [assumption] A unit's artifacts are the files under the record's `construction/<unit>/` folders and its reviews the review entries naming the unit; when there are none, the section says so.

## Out of scope

- Moving to the plan designer canvas (US-0906).
- Editing the graph or reordering units.

## Open questions

None. Assumptions A1–A4 accepted (Q1: A).
