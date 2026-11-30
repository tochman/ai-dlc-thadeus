# Unit Test Instructions: US-0305 Waterfall View

## Test Framework

- **Framework**: Vitest 5.1.0 with jsdom project for renderer tests
- **Config**: `vitest.config.mjs` (renderer project: `tests/renderer/**`, jsdom environment)
- **Locale**: Swedish (sv) for renderer tests

## How to Run This Unit's Tests

```bash
npx vitest run tests/renderer/Waterfall.test.jsx
```

## Expected Coverage Targets

- 80% line coverage floor (project-wide, checked on full suite by CI)
- This component should have thorough coverage of: bar rendering, gate-wait segments, cost track, empty state, reduced motion

## Mocking/Stubbing Guidance

- Mock `detail.spans` with fixture data (stage spans, gate waits, agent spans)
- Mock `cost` prop with `{ available: true, perIntent: { 'dir': { total: 1.23 } } }`
- Mock `t()` via i18n test setup (already configured in renderer project)
- Mock `window.matchMedia` for reduced motion tests

## Test Data Management

- Use inline span fixtures matching the US-0304 `buildSpans` output shape
- Test both in-flight and complete intents
- Test intents with and without token readings

## Test Scope (Standard Strategy)

5-8 tests per component covering:
- Renders bars for each span type (phase, stage, unit, agent)
- Gate-wait hatched segment renders with correct duration
- Header readout matches timeShare
- Cost track renders and ends at total
- Cost track hidden when no readings
- Pause folding for >30 min gaps
- Empty state message
- Reduced motion: no animation classes
- Event click switches to Timeline tab