# Unit Test Instructions: US-0907 Compose Plan Designer

## Test Framework

- **Framework**: Vitest 5.1.0 with jsdom project for renderer tests
- **Config**: `vitest.config.mjs` (renderer project: `tests/renderer/**`, jsdom environment)
- **Locale**: Swedish (sv) for renderer tests

## How to Run This Unit's Tests

```bash
npx vitest run tests/renderer/PlanDesigner.test.jsx
```

## Expected Coverage Targets

- 80% line coverage floor (project-wide, checked on full suite by CI)

## Mocking/Stubbing Guidance

- Mock `window.bridge` methods: getPlanStages, onConfigChanged, previewPlanEdit, applyPlanEdit
- Mock agent channel events
- Mock t() via i18n test setup

## Test Scope (Standard Strategy)

5-8 tests covering:
- Command bar renders with input and Compose button
- Compose button writes compose command to agent tab
- Cmd/Ctrl+K triggers compose
- Before/After toggle renders with color-coded marking
- Reduced motion shows marking without animation