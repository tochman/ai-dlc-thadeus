# Unit Test Instructions: US-0424

## Run

```bash
npx vitest run --project renderer tests/renderer/pulseScene.test.jsx
npx vitest run --project renderer tests/renderer/PulseView.test.jsx
npx vitest run --project main tests/main/i18nKeys.test.js   # only if a locale key changes
npx eslint src/renderer/pulse/scene.js src/renderer/PulseView.jsx
npx prettier --check src/renderer/pulse/scene.js src/renderer/PulseView.jsx
```

## What is tested

| File | Behaviour | FR |
|---|---|---|
| `pulseScene.test.jsx` | The perspective projection: flat at pitch 0, the near edge larger, the inverse exact | FR2, FR6.1 |
| `pulseScene.test.jsx` | `hitTest` and `isOnRing` at ±25°, with zoom and pan; `fitRing` without the HUD | FR6.1, FR1.2 |
| `pulseScene.test.jsx` | `linkBolt`: a new shape at most every 1/3 s, still under reduced motion; `boltStyle` by kind, alpha ≤ 0.8 | FR4, FR5, FR7.1, NFR3 |
| `PulseView.test.jsx` | The legend, key and bars in the elbow; the compact key; the drag reaches 0° and stops at ±25°; a double-click resets the tilt | FR1.1, FR3 |

The tests use a mocked 2D context, as the existing tests do. They need no setup and no network.
