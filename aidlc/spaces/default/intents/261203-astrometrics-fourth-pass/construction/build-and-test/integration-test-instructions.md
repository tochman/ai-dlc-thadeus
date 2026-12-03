# Integration test instructions: US-0425

The boundary that matters is `PulseView.jsx` driving the scene in `src/renderer/pulse/scene.js`: zoom state, reduced motion and the canvas draw calls.

- `npx vitest run tests/renderer/PulseView.test.jsx`: renders the view with a recording canvas and checks the zoom pill (down to 50%, disabled there, reset to 100%), the zoom controls inside `.pulse-controls` under the focus dropdown (FR8), and one still frame under reduced motion (FR3).
- `npx vitest run tests/renderer/pulseScene.test.jsx`: drives `drawFrame` end to end and checks that no text handed to `fillText` holds an emoji or markdown (FR5), that labels stay inside the stage and centred (FR6, FR7), and that bolts start from distinct hub edge points (FR4).

Both run in jsdom with a recording 2D context, not a real browser. The look of the glow is checked by eye in the running app.
