# Unit Test Instructions: US-0087

- **Runner:** vitest, projects `main` (node) and `renderer` (jsdom, Swedish locale). Already set up in `vitest.config.mjs`; nothing to install.
- **Run this work's tests** (from the workspace root):

```bash
npx vitest run tests/main/intentPark.test.js tests/main/ipc.test.js tests/main/projectService.test.js tests/main/i18nKeys.test.js tests/renderer/IntentDetail.test.jsx tests/renderer/ResumeButton.test.jsx tests/renderer/IntentList.test.jsx
```

  Add the state parser's test file to this command if Step 2 puts its cases there.
- **Scope:** about 12 new tests, one per audit finding fixed: parked stage source, fresh unpark status, park-when-parked, unpark-while-working, park request to a live agent, finished intents, label, double-click, shared in-flight, parked readout, empty alert.
- **Coverage:** the project floor is 80% lines over `src/**`. Build and Test checks it on the full suite (`npx vitest run tests/ --coverage`).
- **Mocks:** the CLI runner and `sessionHandoff` are injected or `vi.mock`ed as the existing `intentPark` and `ipc` tests do. Renderer tests stub `window.api.parkIntent` / `unparkIntent` with deferred promises so in-flight states can be asserted.
- **Test data:** state files with a `## Runtime State` block (`- **Parked**: true`, `- **Parked At Stage**: code-generation`) and audit shards with `WORKFLOW_PARKED` rows, written to an `fs.mkdtemp` folder.
