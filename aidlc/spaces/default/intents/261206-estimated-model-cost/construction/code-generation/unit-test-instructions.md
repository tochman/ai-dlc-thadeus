# Unit Test Instructions — US-0090

## Framework

vitest 5.1.0 is already set up in `vitest.config.mjs`. The `main` project runs on node; the `renderer` project runs on jsdom with the Swedish locale. Nothing to install.

## Run this work's tests (from the workspace root)

Main (pricing, opencode, velocity, i18n keys):

```
npx vitest run --project main tests/main/reprice.test.js tests/main/opencodeUsage.test.js tests/main/velocity.test.js tests/main/i18nKeys.test.js
```

Renderer (Cost and Velocity views):

```
npx vitest run --project renderer tests/renderer/CostTab.test.jsx tests/renderer/VelocityView.test.jsx
```

During the TDD loop, run only the file you are working on.

## Coverage

The project floor is 80% line coverage (v8, `src/**`). Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`). These scoped runs do not judge it.

## Mocking and test data

- Pricing tests build a small rates table inline: one opus row, one sonnet row, one haiku row. They never read the real `model-rates.json`.
- opencode tests use the in-memory message rows the existing `opencodeUsage.test.js` uses. They never read `~/.local/share/opencode`.
- Renderer tests pass cost props with `estimated: true` or `false`. They look for text through the Swedish locale, as the existing tests do.
- Fixtures under `tests/fixtures/cost` are reused, not changed.
