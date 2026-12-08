# Integration Test Instructions: US-0424

The boundary is the scene module (`scene.js`) driven by the view (`PulseView.jsx`). `tests/renderer/PulseView.test.jsx` covers it: the HUD in `.lcars-df-arm`, the drag to 0° and the ±25° stop, the double-click reset, and opening a file at its projected spot after a tilt.

```bash
npx vitest run --project renderer tests/renderer/PulseView.test.jsx tests/renderer/pulseScene.test.jsx
```

By hand in the running app (not done yet): open Astrometrics, check the elbow layout, drag the ring flat and back, watch bolts appear in their line's colour, and turn on reduced motion to see still bolts.
