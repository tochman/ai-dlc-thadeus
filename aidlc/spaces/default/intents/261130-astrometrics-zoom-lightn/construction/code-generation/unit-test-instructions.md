# Unit test instructions

## Sources
- `code-generation-plan.md`; team Testing Posture (vitest, renderer project in jsdom with the Swedish locale)

## Commands
Run only the files a step touches:

```
npx vitest run --project renderer tests/renderer/pulseScene.test.jsx
npx vitest run --project renderer tests/renderer/PulseView.test.jsx
npx vitest run --project main tests/main/i18nKeys.test.js
```

Lint and format on the touched files:

```
npx eslint src/renderer/PulseView.jsx src/renderer/pulse/scene.js tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx
npx prettier --check src/renderer/PulseView.jsx src/renderer/pulse/scene.js src/renderer/theme.css src/shared/locales/sv.json src/shared/locales/en.json tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx
```

## What each file covers
- `pulseScene.test.jsx`: `zoomAt`, `clampZoom`, `clampPan`, `screenToScene`, hit-testing at zoom, pan and tilt, `traceStyle`, `beadPosition`, `DEFAULT_TILT`, `boltPath`, `admitFlash`, `flashAlpha`.
- `PulseView.test.jsx`: the zoom block, its limits, readout and keys, empty-ring hiding, default tilt, double-click reset, reduced motion (no bead, no flashes).
- `i18nKeys.test.js`: the new `pulse.zoom.*` keys exist in both languages.

## Coverage
The 80% line floor is checked by Build and Test on the full suite (`npx vitest run tests/ --coverage`), not per step.
