# Requirements: US-0308 Bridge replay

## Intent analysis

The person wants to scrub through one intent's history and watch it play back: the stage cards, the waterfall and the readouts as they stood at any moment. Source: the story in `docs/features/epic-03-audit-timeline.md` [desc]. Scope: ultra-express [scope]. It builds on the spans and `stateAt` from US-0304, US-0305 and US-0306, which are done.

## Functional requirements

- **FR1 Replay tab.** The intent detail gets a Replay tab with a scrubber (playhead over the intent's whole time range), the stage cards, the waterfall and the readouts, all drawn at the playhead time.
  - FR1.1 Stage card status at playhead `t` equals `stateAt(events, t)` for every stage.
  - FR1.2 The waterfall shows only what had started by `t`; open bars end at `t`.
  - FR1.3 Readouts show the playhead's clock time, the elapsed time since the intent started and the stage in progress.
- **FR2 Play.** Space (and a Play/Pause pill) plays from the playhead at the chosen speed (1×, 10×, 60×, 600×); playback stops at the end.
- **FR3 Skip idle.** With Skip idle on, playback jumps over gaps with no running stage longer than 2 minutes and briefly shows the skipped length ("+14 min").
- **FR4 Markers.** Stage starts, gates, questions and parks are markers on the scrubber. `]` moves to the next marker, `[` to the previous one.
- **FR5 Question ghost.** When the playhead is inside a question span, a read-only ghost shows the question, its options and the reply that was given (or "no reply yet").
- **FR6 Live follow.** For an intent in flight the playhead follows now. Moving it stops the follow; "Return to live" restores it.
- **FR7 Accessibility.** The scrubber is a slider (arrow keys step, Home/End jump); every control has a label. Under reduced motion the playhead moves without transitions.
- **FR8 Text and look.** All text through `t()` in sv and en; LCARS look (pills for actions, blocks for readouts).

## Non-functional requirements

- **NFR1 Performance.** Scrubbing `261119-spec-kit-framework` holds 60 fps on an M1; measured and written down in the story.
- **NFR2 Quality.** TDD, coverage stays at or above 80%, ESLint and Prettier clean.

## Constraints

- No new dependency; reuse `buildSpans`, `stateAt`, `timeShare` and the Waterfall's drawing.
- The replay computes from data the renderer already has (`detail.events`, `detail.spans`); no new IPC.

## Assumptions

- A1 [assumption] Replay is its own tab rather than a scrubber over every tab; the Pipeline and Waterfall tabs stay as they are.
- A2 [assumption] The stage cards in Replay are a compact list per phase built from `stateAt`, not the full Pipeline component (which shows live-only actions).
- A3 [assumption] The question text, options and reply come from the audit events' fields; where the log holds no options, the ghost shows the question and reply only.
- A4 [assumption] Speeds are fixed at 1×, 10×, 60× and 600×; the default is 60×.

## Out of scope

- Recording the replay to video.
- Replaying cost or tokens over time.

## Open questions

None.
