# Unit test instructions: US-0425

## Scoped run (during Code Generation)

```
npx vitest run tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx
```

Run it once before the first Red step to confirm it is green, then after each Red step (it must fail) and each Green or Refactor step (it must pass).

## Lint and format (touched files)

```
npx eslint src/renderer/pulse/scene.js src/renderer/PulseView.jsx tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx
npx prettier --check src/renderer/pulse/scene.js src/renderer/PulseView.jsx src/renderer/theme.css tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx
```

## Coverage

The floor is 80% line coverage (v8, `vitest.config.mjs`). Build and Test checks it on the full suite with `npx vitest run tests/ --coverage`. It is not run during Code Generation.
