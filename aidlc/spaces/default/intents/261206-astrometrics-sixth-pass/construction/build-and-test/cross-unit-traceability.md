# Cross-Unit Traceability — US-0427

One stage-level implementation (no Units). Requirement → code → tests is in `../code-generation/traceability.json`.

| Requirement | Code | Tests |
|---|---|---|
| FR1 names on the sphere | `src/renderer/pulse/scene.js` (`sphereLabel`, `drawSphere`) | `tests/renderer/pulseScene.test.jsx` |
| FR2 two-layer network | `scene.js` (`netShape`, `tipper`, `drawSphere`) | `pulseScene.test.jsx` |
| FR3.1 perf | `scripts/perf.mjs`, `src/main/index.js` | `tests/main/windowOptions.test.js`, `test-results.md` |
| FR3.2–FR3.6 speed | `scene.js`, `src/renderer/PulseView.jsx` | `pulseScene.test.jsx`, `PulseView.test.jsx` |
| FR3.7 touch cap | `src/main/pulse.js` | `tests/main/pulse.test.js` |
| FR4 nothing else breaks | — | full suite green |
