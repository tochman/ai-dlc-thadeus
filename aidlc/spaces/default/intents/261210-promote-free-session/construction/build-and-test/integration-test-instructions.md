# Integration Test Instructions: US-1506

The key boundaries are main and the renderer over IPC, and main and the file system (`.thadeus/promotions.json`, the journal, `specs/`).

## Covered by existing test files (vitest)

- `tests/main/ipc.test.js`: `freeflight:promote`, `freeflight:frameworks` and `freeflight:share` through the real handlers. A new intent or a new Spec Kit feature resolves a pending promotion, including Spec Kit in an AI-DLC project (FR3.5). Runs in Node.
- `tests/main/promotions.test.js` and `tests/main/freeShareCache.test.js`: real files in a temporary folder.
- `tests/renderer/FreeFlightView.test.jsx`: the view against a mocked `window.api`, in jsdom (a DOM emulator, not a real browser).

```bash
npx vitest run --project main tests/main/ipc.test.js tests/main/promotions.test.js tests/main/freeShareCache.test.js
npx vitest run --project renderer tests/renderer/FreeFlightView.test.jsx
```

## Not automated

No Playwright test was added. The flow in the built app is checked by hand: promote a session, see the request in the agent tab unsent, send it, and see "Promoted to …" once the intent appears.

## Data

Temporary folders per test, and a fake clock for the 2-hour window. This repository's journal is used only by the NFR2 timing probe, which is read-only and not kept.
