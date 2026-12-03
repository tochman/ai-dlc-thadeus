# Unit test instructions: US-0306

## Setup

`npm ci` once. vitest 5.1.0 with the `main` (node) and `renderer` (jsdom, Swedish locale) projects from `vitest.config.mjs`.

## Run this work's tests

```
npx vitest run --project main tests/main/units.test.js
npx vitest run --project renderer tests/renderer/BoltDag.test.jsx
npx vitest run --project main tests/main/i18nKeys.test.js
```

Confirmed 2026-12-03: both projects are defined in `vitest.config.mjs`. The locale files are `src/shared/locales/sv.json` and `en.json` (the plan's `src/renderer/i18n/` path is wrong).

Never run a bare `npm test` here: the full suite with coverage is Build and Test's job.

## Lint the changed files

```
npx eslint src/main/parsers/units.js src/main/projectService.js src/renderer/BoltDag.jsx src/renderer/IntentDetail.jsx tests/main/units.test.js tests/renderer/BoltDag.test.jsx
npx prettier --check src/main/parsers/units.js src/main/projectService.js src/renderer/BoltDag.jsx src/renderer/IntentDetail.jsx src/renderer/theme.css tests/main/units.test.js tests/renderer/BoltDag.test.jsx
```

## Coverage

The floor is 80% line coverage, v8, over `src/**`. It is checked in Build and Test (`npx vitest run tests/ --coverage`).

## Mocking

- **Clock:** `vi.useFakeTimers()` and `vi.advanceTimersByTime(1000)`.
- **Reduced motion:** stub `window.matchMedia` when a test needs it; CSS alone carries the reduced-motion look.
- **Overflow:** jsdom has no layout, so stub `clientWidth` and `clientHeight` on the container, or `getBoundingClientRect`, to show or hide the minimap.
- **File opening:** `onOpenFile` is a `vi.fn()`.

## Test data

Build small DAGs and audit events in the test (two or three units: one done, one running, one pending). `buildSpans` from `spans.js` makes the spans from those events.
