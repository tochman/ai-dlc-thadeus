# Integration Test Instructions: US-0308

The boundary is the Replay tab in the intent detail: `IntentDetail.jsx` passes `events` and `spans` to `Replay.jsx`, which uses `replay.js`, `stateAt` and `Waterfall`. `tests/renderer/IntentDetail.test.jsx` opens the tab. `tests/renderer/Replay.test.jsx` drives the slider, playback, markers, the ghost and live follow.

```bash
npx vitest run --project renderer tests/renderer/IntentDetail.test.jsx tests/renderer/Replay.test.jsx tests/renderer/replayHelpers.test.jsx tests/renderer/Waterfall.test.jsx
```

By hand in the running app (not done yet):
- Open `261119-spec-kit-framework` and pick Replay.
- Scrub and measure the frame rate in DevTools' Performance panel (NFR1, 60 fps on an M1). Write the result in the story.
- Play at 600× with Skip idle on.
- Step with `[` and `]`.
- Open an intent in flight and check live follow.
