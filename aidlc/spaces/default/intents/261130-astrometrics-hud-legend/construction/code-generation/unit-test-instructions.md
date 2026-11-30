# Unit test instructions (US-0423)

- Scoped command: `npx vitest run --project renderer tests/renderer/PulseView.test.jsx tests/renderer/pulseScene.test.jsx`
- Runner: vitest renderer project (jsdom, Swedish locale); no setup beyond `npm install`.
- Locale keys: `npx vitest run --project main tests/main/i18nKeys.test.js` (en and sv must match).
- Coverage floor: 80% line coverage, checked by Build and Test on the full suite (`npx vitest run tests/ --coverage`).
