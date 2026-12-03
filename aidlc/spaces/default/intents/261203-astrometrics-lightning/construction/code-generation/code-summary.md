# Code Summary: US-0424, Astrometrics third pass

## What was built

- **Perspective ring** (`src/renderer/pulse/scene.js`): `projectTilt` rotates by pitch and yaw and divides by depth (camera at 3 × the ring radius); `unprojectTilt` intersects the pointer ray with the ring plane. `TILT` and the shear are gone. One projection `P` places the scope, the ring (stamped as a 48-wedge triangle mesh), marks, names, words, bolts and the callout anchor; text and marks scale by depth. Pitch 0 and yaw 0 draw a flat circle.
- **Hit-testing and fit**: `hitTest` and `isOnRing` use the inverse at every tilt, zoom and pan. `fitRing(w, h)` takes no HUD box; `HUD_GAP` is removed.
- **Lightning links**: `linkBolt` (seeded by link key + 1/3 s slot, so at most 3 shapes a second; still under reduced motion) and `boltStyle` (file actions thicker and brighter; core alpha at most 0.8). `drawLinks` replaces the dashed traces and beads; asteroid trails are gone; `drawFlashes` and `drawLinks` share `strokeBolt`. `FLASH_CAP` stays.
- **Elbow HUD** (`src/renderer/PulseView.jsx`, `src/renderer/theme.css`): the tools legend, the bars and the key are passed as `DiagonalFrame`'s `arm` and styled as LCARS arm blocks; the `hud` state and its measuring effect are removed. The compact class sits on each panel. The canvas exposes `data-pitch` and `data-yaw`.

## Tests

`tests/renderer/pulseScene.test.jsx` and `tests/renderer/PulseView.test.jsx`: 106 passed. No new strings, so `sv.json`/`en.json` are unchanged.

## Not done

No new dependency, no WebGL, no change to the snapshot or attribution.
