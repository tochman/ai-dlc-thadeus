# Requirements: US-0307 Timeline lenses

## Intent analysis

The Timeline tab (`Timeline.jsx`) shows one flat, virtualized list, newest first. It hides the noisy events (`NOISY_EVENTS` in `audit.js`) unless a checkbox is ticked, and it filters by type and stage. US-0307 adds three lenses (Compact, Timeline, Full) and groups the events that belong together. Source: `docs/features/epic-03-audit-timeline.md` US-0307 [desc]. The data comes from what the app already loads: `detail.events`, the parsed audit events with `event`, `fields`, `timestamp` and `key`.

## Functional requirements

- **FR1 Grouping (pure function)**
  - FR1.1 `src/shared/eventGroups.js` exports `groupEvents(events)`, a pure function. It returns the events in order, each event either on its own or in exactly one group `{kind, stage, events, startMs, endMs, summary}`.
  - FR1.2 **Gate group:** from `STAGE_AWAITING_APPROVAL` for a stage to that stage's next `GATE_APPROVED` or `GATE_REJECTED`. The group takes in the questions asked and answered for that stage in between. The summary carries the stage, the wait (end minus start) and the outcome (approved, rejected, or still open).
  - FR1.3 **Review group:** the `REVIEW_REQUESTED` and `REVIEW_COMPLETED` events of one stage (and unit, when there is one) that follow each other with no gate between them. The summary lists each round's verdict in order, for example `NOT-READY → READY`.
  - FR1.4 **Jump group:** a `STAGE_JUMPED` and the events it set off at the same time (the same timestamp). The summary carries the direction, source, target and the number of entries in `Invalidated Downstream Artifacts`. When that field is missing or can't be read, the number is 0.
  - FR1.5 An event that fits no group stays on its own. Running `groupEvents` twice on the same events gives the same result.
- **FR2 Lens switch**
  - FR2.1 A three-way LCARS switch above the filters: Compact, Timeline, Full. Timeline is the default.
  - FR2.2 **Timeline:** today's list, unchanged: noisy events hidden unless the checkbox is ticked, no groups.
  - FR2.3 **Compact:** each group shows as one row naming its summary (FR1.2–FR1.4). Expanding the row shows the group's events, oldest first. Events that are not in a group show as they do today. Noisy events are hidden.
  - FR2.4 **Full:** every event shows, noisy ones included, and the noise checkbox is hidden. The events of one group are joined by a gutter line on the left.
- **FR3 Kept state**
  - FR3.1 The type and stage filters stay set when the lens changes.
  - FR3.2 The scroll position is kept: the first row in view before the switch, or the group that holds it, stays in view after the switch.
  - FR3.3 The chosen lens is saved in the app settings (`timelineLens`), the same way `useFold` saves its state, and is restored after a restart. A failed read falls back to Timeline; a failed save keeps the choice for this session. Both are logged.
- **FR4 Form**
  - FR4.1 Every new text goes through `t()` with keys in `sv.json` and `en.json`. The look follows LCARS.
  - FR4.2 The Waterfall's jump into the Timeline (US-0310 FR5) still opens its event in every lens. In Compact, it opens the group that holds the event.

## Non-functional requirements

- **NFR1** Switching lens on `261119-spec-kit-framework` (about 3,000 events) takes under 100 ms. Groups are computed once per change to the events (`useMemo`), not on each switch. A test measures `groupEvents` on that intent's events.
- **NFR2** No new dependency, and the list stays virtualized.
- **NFR3** Tests cover each group kind, an open gate, a missing invalidated list, each lens, kept filters, and the saved lens. Line coverage stays at or above 80%. ESLint and Prettier are clean.

## Constraints

- TDD: a failing test before each behaviour. Renderer tests run in jsdom.
- `NOISY_EVENTS` stays the single list of noisy events.

## Assumptions

- A1 [assumption] A gate group takes in the `QUESTION_ASKED`, `QUESTION_ANSWERED` and `QUESTION_REPLIED` events of the same stage between its start and its end. Other events in that window show on their own, around the group row.
- A2 [assumption] In Compact, a group that matches the type or stage filter shows whole when any of its events matches.
- A3 [assumption] The scroll anchor is the first row in view, the same `anchor` the list already tracks for new events.
- A4 [assumption] The speed test runs `groupEvents` plus the filter over the real audit files of `261119-spec-kit-framework` in the `main` project, and its limit is 100 ms. It does not time a full jsdom render.

## Out of scope

- New kinds of group beyond gate, review and jump.
- Changes to the Waterfall or to how events are parsed.

## Open questions

See `requirements-analysis-questions.md` (Q1: accept A1–A4).
