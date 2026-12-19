# Unit Test Instructions: U3 u3-astrometrics

## Framework

vitest 5.1.0, `main` (node) and `renderer` (jsdom, Swedish locale) projects from the existing `vitest.config.mjs`. Playwright 1.65 with U2's `playwright.visual.config.mjs` for screenshots. Nothing to install.

## Run this unit's tests

From the workspace root:

```bash
npx vitest run --project main tests/main/pulse.test.js tests/main/i18nKeys.test.js
```

```bash
npx vitest run --project renderer tests/renderer/PulseView.test.jsx tests/renderer/pulseScene.test.jsx
```

Screenshots (local only, before a release; builds the app first):

```bash
npm run test:visual
```

During the TDD loop run only the file being worked on, for example `npx vitest run --project renderer tests/renderer/PulseView.test.jsx`.

## Expected coverage

The project's 80% line floor (v8, `src/**`) is measured by Build and Test on the full suite; this unit's run does not judge it. Each of FR3.1 to FR3.5 has at least one unit test; FR4.1 (Astrometrics part) is covered by the screenshot suite, which also asserts the ring's size and bounds.

## Mocking and test data

- `pulse.test.js`: a small free-session index fixture (U1 v4 shape) in the test's temp folder plus stubbed live touches; no real journals.
- Renderer tests: stub the stage size (container width and height) and `ResizeObserver`; small inline feed fixtures with emoji and markdown labels and one busy agent.
- Screenshots: the U2 fixture project with live stand-in agents from `tests/e2e/standInTools.js`; fixed window sizes for full screen and window, frozen time.
