# Requirements: US-1507, an LCARS Free flight list

Story: `docs/features/epic-15-free-flight.md` US-1507 (EPIC-15, v0.4.2). Answers in `requirements-analysis-questions.md`.

## Functional requirements

- **FR1 (layout, Q1 A):** Free flight is laid out like the intents view. A `ListDrawer` on the left holds one LCARS row per session, built from the intents list's row classes (`intent-rows`, `intent-row`, `intent-row-top`, `intent-slug`, `intent-cost`, `intent-row-meta`): the coloured elbow tab, the title, the cost on the right and a meta line. The chosen session's turns, files and commits show beside the drawer. The first session is chosen when the view opens. Rows appear with the same `stagger` rise as intents.
  - Pass: the session rows render inside `ListDrawer` with the `intent-row` classes, and choosing a row shows that session's details.
- **FR2 (stays in its view):** the Free flight view fills only its own area and scrolls inside it. It never draws over the terminal or the Quick commands bar.
  - Pass: `.free-flight-view` gets `flex: 1; min-height: 0; overflow: auto`, as `.features-view` has. The drawer list scrolls on its own.
- **FR3 (branch once):** the branch appears once per row, on the meta line, and never in the title.
  - Pass: no row shows the branch text twice.
- **FR4 (telling sessions apart, Q2 A):** a session with a saved title shows that title. Without one, the title is its start time to the second ("14:03:27"). The meta line shows the date, coding tool, branch, turn count and first changed file. Sessions stay sorted newest first.
  - Pass: two sessions that start in the same minute on the same branch show different titles.
- **FR5 (width):** a row's title and meta start at the left of the row, after the elbow, with no empty space before them.
  - Pass: no `justify-content: flex-end` or right-aligned title in the row.
- **FR6 (no cost, Q3 C):** a session without a cost shows "–" with the same tooltip as the intents list, never a bare "–" in a chip.
  - Pass: the cost place has the intents list's tooltip text.
- **FR8 (no framework sessions, added 2026-12-05 at the person's request):** a session with any turn classified as AI-DLC or Spec Kit (`kind !== 'free'`) is left out of Free flight entirely. Today `freeSessions.js:306` lists a session when any one turn is free, so a whole AI-DLC session shows because of one unmarked turn. The project total counts only listed sessions.
  - Pass: a session with one AI-DLC turn and several free turns is not listed; a session with only free turns is.
- **FR7 (texts):** every new text goes through `t()` in Swedish and English.

## Non-functional requirements

- **NFR1:** the existing actions keep working: Open (resume the session) and the total. Their `data-testid` values stay or are renamed with the tests updated, never dropped.
- **NFR2:** no change to how sessions are read or summarised in `src/main/freeSessions.js`, with one exception: it stops building the "date time · branch" default title (`stamp()`), so the renderer can tell a saved title from none and build the FR4 title itself.

## Out of scope

The hooks banner on projects without hooks. US-1504–US-1506.
