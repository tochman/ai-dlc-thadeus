# Unit Test Instructions: US-1306

Run only the files this story touches, by path. The full suite with coverage runs at Build and Test and in CI.

## Main process (node)

```
npx vitest run tests/main/aiShare.test.js tests/main/settings.test.js tests/main/git.test.js
```

## Renderer (jsdom, Swedish locale)

```
npx vitest run tests/renderer/StoryCost.test.jsx tests/renderer/CostPanel.test.jsx tests/renderer/VelocityView.test.jsx tests/renderer/ProjectSettingsView.test.jsx
```

Use the existing renderer test file names where they differ; add new ones beside them.

## i18n

```
npx vitest run tests/main/i18nKeys.test.js
```

## Lint and format (touched files only)

```
npx eslint src/main/aiShare.js src/main/git.js src/main/settings.js src/main/ipc.js
npx prettier --check src/main/aiShare.js
```

## Floors

- TDD: each behaviour gets a failing test first (Red), then code (Green), then refactor.
- Line coverage stays at or above 80% (v8, `src/**`). Build and Test checks it on the full suite: `npx vitest run tests/ --coverage`.
- Fixtures only: no real `~/.claude` folder, no real git repository, no network.
