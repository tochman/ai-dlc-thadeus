# Unit Test Instructions

## Framework and Configuration

- Vitest 5.1.0; renderer tests run in jsdom through the `renderer` project configured in `vitest.config.mjs`.
- Existing React Testing Library and i18n test setup are used. No test configuration change is planned.

## Unit-Scoped Command

Run from the workspace root:

```bash
npx vitest run --project renderer tests/renderer/SpeckitFeatures.test.jsx tests/renderer/SpeckitShell.test.jsx
```

This command is runnable before the first test-first cycle and limits execution to the existing Spec Kit view tests. If new focused test files are added, include their exact paths in this command and in the plan's verification step.

## Test Scope and Ordering

- Follow TDD for each applicable frontend behavior: add a failing renderer test, record the Red output, implement the smallest passing change, then refactor while the focused tests remain green.
- Cover the requirements with focused cases for multi-feature flow progress and active state; selected-feature summary and contextual task/artifact access; command and agent-activity distinction; existing selection, live-update, archive, and command behavior; supported-layout readability and non-color cues; and Swedish/English text plus keyboard operation.
- Existing `SpeckitFeatures.test.jsx`, `SpeckitShell.test.jsx`, and related Spec Kit renderer tests remain regression coverage; do not duplicate an existing case without a requirement-specific gap.
- Data-model, repository, API, and main-process test layers are not applicable: this change reorganizes an existing renderer view and consumes existing bridge data.

## Expected Coverage

- Express uses Minimal strategy: one verifiable test per requirement and a happy-path test for each changed component; the existing suite must remain green.
- The project-wide 80% line coverage floor applies and is checked by Build and Test on the full suite. The focused renderer command is not the full-suite coverage measurement.

## Test Data and Doubles

- Use the `window.bridge` stubs and representative feature fixtures already established in the Spec Kit renderer tests.
- Include multiple features with distinct recorded flow states, active and non-active features, task counts, accessible artifacts, and agent activity where the behavior under test needs them.
- Keep assertions on user-visible content, accessible roles, and stable `data-testid` hooks; do not infer completion from agent activity or from absent/unreadable progress data.
