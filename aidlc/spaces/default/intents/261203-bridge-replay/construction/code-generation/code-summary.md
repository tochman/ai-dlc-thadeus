# Code Summary: US-0308 Bridge replay

## What was built

The intent detail has a new Replay tab. It has:

- a scrubber (a native range slider) with marker ticks for stage starts, gates, questions and parks
- a Play/Pause pill and Space to play, at 1×, 10×, 60× or 600×
- Skip idle, which jumps gaps over 2 minutes and shows "+N min" for a short time
- `[` and `]` to step between markers
- stage cards from `stateAt` at the playhead, and the waterfall cut at the playhead
- readouts in Blocks: clock, elapsed time and the stage in progress
- a read-only question ghost that shows the reply, or "no reply yet"
- live follow with "Return to live"

## Files

- New: `src/renderer/replay.js`, a set of pure helpers: `clipSpans`, `markersOf`, `stepMarker`, `advance`, `questionAt` and `currentStage`.
- New: `src/renderer/Replay.jsx`, the component. It plays back on a `requestAnimationFrame` loop.
- Changed: `src/renderer/Waterfall.jsx`. `findGaps(rows, threshold = PAUSE_THRESHOLD)` now takes an optional threshold.
- Changed: `src/renderer/IntentDetail.jsx`, which adds the `replay` tab.
- Changed: `src/shared/locales/sv.json` and `en.json`, which add `intents.tabs.replay` and `intents.replay.*` (17 keys).
- Changed: `src/renderer/theme.css`, which adds the LCARS replay styles. Transitions run only under `prefers-reduced-motion: no-preference`.
- Tests:
  - new `tests/renderer/replayHelpers.test.jsx` (14 tests)
  - new `tests/renderer/Replay.test.jsx` (9 tests)
  - one tab test added to `tests/renderer/IntentDetail.test.jsx`

## Results

- Unit-scoped renderer run: 4 files and 63 tests pass. The run covered replayHelpers, Replay, IntentDetail and Waterfall.
- `tests/main/i18nKeys.test.js`: 4 tests pass.
- ESLint is clean on the touched files. Prettier check passes.
- No new dependency.

## Deviations from the plan

- The helper tests are in `tests/renderer/replayHelpers.test.jsx`, not in `replay.test.js`:
  - The renderer project only picks up `*.test.jsx`.
  - A file named `replay.test.jsx` would clash with `Replay.test.jsx` on macOS, whose file system ignores case.
- The locale files are in `src/shared/locales/`, not in `src/renderer/`.

## Left for Build and Test

- NFR1: the 60 fps measurement while scrubbing `261119-spec-kit-framework` on an M1.
- NFR2: the full suite with coverage.
