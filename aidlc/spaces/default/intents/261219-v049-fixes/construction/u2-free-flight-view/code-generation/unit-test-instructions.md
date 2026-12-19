# Unit Test Instructions: U2 u2-free-flight-view

## Framework

vitest 5.1.0, `renderer` project (jsdom, Swedish locale) from the existing `vitest.config.mjs`. Playwright 1.65 (already installed) with the new `playwright.visual.config.mjs` for screenshots. Nothing to install.

## Run this unit's tests

From the workspace root:

```bash
npx vitest run --project renderer tests/renderer/FreeFlightView.test.jsx tests/renderer/IntentList.test.jsx tests/renderer/IntentDetail.test.jsx tests/renderer/TokenDetail.test.jsx
```

```bash
npx vitest run --project main tests/main/i18nKeys.test.js
```

Screenshots (local only, before a release; builds the app first):

```bash
npm run test:visual
```

During the TDD loop run only the file being worked on, for example `npx vitest run --project renderer tests/renderer/FreeFlightView.test.jsx`.

## Expected coverage

The project's 80% line floor (v8, `src/**`) is measured by Build and Test on the full suite; this unit's run does not judge it. Each of FR2.1, FR2.2, FR2.3 has at least one unit test; FR4.1 (Free flight part) and FR4.2 are covered by the screenshot suite.

## Mocking and test data

- Renderer tests: mock `window.api` (`freeflight:list` and detail) with small inline free-session entries in the U1 shape, including one with a framework turn and its link, as the existing `FreeFlightView.test.jsx` does.
- Screenshots: one fixture project with one intent and one free session, built by the stand-in tools in `tests/e2e/standInTools.js`; fixed window size and frozen time so the baselines are stable.
