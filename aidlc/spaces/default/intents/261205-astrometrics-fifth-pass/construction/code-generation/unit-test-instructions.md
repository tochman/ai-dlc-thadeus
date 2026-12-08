# Unit Test Instructions — US-0426

## Framework
vitest 5.1.0, already set up in `vitest.config.mjs` with the `main` (node) and `renderer` (jsdom, Swedish locale) projects. Nothing new to install.

## Run this work's tests
From the workspace root:

```
npx vitest run tests/main/pulse.test.js tests/main/agentAdaptersPulse.test.js tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx
```

During the TDD loop, run only the file being worked on, for example `npx vitest run tests/renderer/pulseScene.test.jsx`.

## Expected coverage
The project floor is 80% line coverage (v8, over `src/**`). Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`), not on this run. New helpers in `scene.js` are pure and should be fully covered.

## Mocking and stubbing
- Canvas: the mocked 2D context already used in `pulseScene.test.jsx` (counts strokes, alpha, shadowBlur).
- Time: pass `now` explicitly to the pure helpers. Use `vi.useFakeTimers()` and a stubbed `requestAnimationFrame` in `PulseView.test.jsx`, as the existing 30 fps and hidden tests do.
- Reduced motion: the `motion` option or `html[data-motion]`, as existing tests do.
- Bridge: the existing `window.bridge.pulse` stub in `PulseView.test.jsx`.

## Test data
- Snapshots `{ agents, files, touches }` built inline, as today.
- Harness payloads: Claude Code and OpenCode child-agent start, activity and end fixtures under `tests/fixtures/agent-events/`. Add new fixture files there if the spike finds that the current ones lack names.
