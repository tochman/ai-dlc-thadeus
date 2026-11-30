# Code Summary: Astrometrics zoom, stronger pulses, lightning and default tilt

## Sources
- `code-generation-plan.md` (steps 0 to 14), `inception/requirements-analysis/requirements.md` (FR1 to FR10, NFR1 to NFR5)

## US-0421 (merged in #206)
- `src/renderer/pulse/scene.js`: `clampZoom`, `clampPan`, `zoomAt`, `screenToScene`; `hitTest` and `isOnRing` take the view; `traceStyle`, `beadPosition`; `drawTraces` with glow, moving dashes and a bead; `drawFrame` zooms and pans the geometry only. (FR1 to FR3)
- `src/renderer/PulseView.jsx`: zoom and pan state, wheel, drag, keys `+ - 0`, the `pulse-zoom` block with its readout; CSS in `theme.css`; `pulse.zoom.*` keys in `sv.json` and `en.json`. (FR1, FR4, NFR1)

## US-0422
- `scene.js`: `DEFAULT_TILT` (yaw −5, pitch 15); `FLASH_CAP`, `boltPath`, `admitFlashes`, `flashAlpha` and a private `drawFlashes`, called in tilted space only when motion is on. `buildScene` now also returns `flashes`, one candidate per touch. (FR5 to FR10, NFR3, NFR4)
- `PulseView.jsx`: starts at `DEFAULT_TILT`; double-click on the ring resets the tilt and keeps zoom and pan. (FR8, NFR5)

## Deviations from the plan
- **Stateless flashes.** The plan named `admitFlash(list, event, now)` with a list kept in `PulseView`. Built instead as `admitFlashes(events, now)`: each frame replays the last 2 s of time-sorted touches with the same caps (8 per second, 2 per place per second). Nothing is kept between frames, so the list is bounded by construction and `PulseView` needed no change. A `ponytail:` comment names the edge case of the 2 s look-back.
- **Soft flash source (FR6).** The pulse data has no token events, so a touch with no file mark makes the soft flash, beside its agent's word. This is the fallback the requirements allow.
- **One old test changed on purpose.** "links a word to its file" asserted no straight segments; the flash is drawn with them now, so it asserts flashes with motion on and none with motion off.

## Tests
- `tests/renderer/pulseScene.test.jsx` and `tests/renderer/PulseView.test.jsx`: 88 passed. ESLint and Prettier clean on the touched files.

## Check by eye (owed)
- Glow, dashes, bead and zoom feel (US-0421); flash look, rate under a busy agent, and the default tilt (US-0422) in the built app.
