# Unit Test Instructions: US-0310

## Setup
Existing vitest 5.1 config (`vitest.config.mjs`), projects `main` (node) and `renderer` (jsdom, Swedish locale). Nothing new to install.

## Run this work's tests
Runnable before the first Red step:

```bash
npx vitest run --project main tests/main/spans.test.js
npx vitest run --project renderer tests/renderer/Waterfall.test.jsx tests/renderer/Timeline.test.jsx
```

Lint on changed files:

```bash
npx eslint src/main/parsers/spans.js src/renderer/Waterfall.jsx src/renderer/Timeline.jsx src/renderer/IntentDetail.jsx
npx prettier --check src/main/parsers/spans.js src/renderer/Waterfall.jsx src/renderer/Timeline.jsx src/renderer/IntentDetail.jsx
```

## Coverage
The project floor is 80% line coverage over `src/**`. Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`); these scoped runs do not judge it.

## Mocking
- Live growth: `vi.useFakeTimers()` and `vi.setSystemTime()`, then `vi.advanceTimersByTime(1000)` inside `act()`.
- Reduced motion: stub `window.matchMedia` per test.
- Scroll: stub `Element.prototype.scrollIntoView` with `vi.fn()` (jsdom has none).

## Test data
Hand-built span arrays in the Waterfall tests; hand-built audit events (`{ event, category, fields, timeMs, key }`) in the spans tests. Times in whole minutes from a fixed base so lengths read plainly.
