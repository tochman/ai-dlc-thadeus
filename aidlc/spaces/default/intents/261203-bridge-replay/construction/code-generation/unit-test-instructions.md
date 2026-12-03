# Unit Test Instructions: US-0308 Bridge replay

## Commands for this unit only

```bash
npx vitest run --project renderer tests/renderer/replayHelpers.test.jsx tests/renderer/Replay.test.jsx tests/renderer/Waterfall.test.jsx tests/renderer/IntentDetail.test.jsx
npx eslint src/renderer/replay.js src/renderer/Replay.jsx src/renderer/Waterfall.jsx src/renderer/IntentDetail.jsx
npx prettier --check src/renderer/replay.js src/renderer/Replay.jsx src/renderer/Waterfall.jsx src/renderer/IntentDetail.jsx src/shared/locales/sv.json src/shared/locales/en.json
```

## What they cover

- `replayHelpers.test.jsx` (not `replay.test.js`: the renderer project only picks up `*.test.jsx`, and `replay.test.jsx` would clash with `Replay.test.jsx` on a case-insensitive disk): the pure helpers (clip, markers, step, advance with skip idle, question at t, current stage) and `findGaps` with a threshold.
- `Replay.test.jsx`: the tab's behaviour in jsdom with the Swedish locale. Playback runs on fake timers, and `requestAnimationFrame` is stubbed.
- The existing Waterfall and IntentDetail tests stay green.

## Coverage

The 80% line-coverage floor (v8, `src/**`) is checked in Build and Test with `npx vitest run tests/ --coverage`. This stage does not check it.
