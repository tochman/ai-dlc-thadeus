# Integration Test Instructions — US-0426

Key boundaries and the tests that cover them (vitest, from the workspace root):

| Boundary | Test | Runs in |
|---|---|---|
| Harness event → agent record (Claude Code and OpenCode child start, activity, end) | `npx vitest run tests/main/agentEvents.test.js tests/main/agentAdaptersPulse.test.js tests/main/pulse.test.js` | Node |
| Snapshot over the bridge → PulseView draw loop (wake on snapshot, hover and drag, stop when settled, hidden, reduced motion) | `npx vitest run tests/renderer/PulseView.test.jsx` | jsdom (DOM emulator) |
| Scene build → canvas drawing (eases, cross-fade, spheres, centre bolts, hit-testing) | `npx vitest run tests/renderer/pulseScene.test.jsx` | jsdom with a mocked 2D context |

Fixtures: `tests/fixtures/agent-events/` (six new start, activity and end files for the two harnesses).

Not covered here: the look of glow, rims and colours on a real canvas. jsdom does not paint, so that is checked by hand in the running app (`npm run dev`) and with the release `.dmg`.
