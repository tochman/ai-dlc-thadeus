# Unit Test Instructions: US-0082

- **Framework:** vitest, already configured in `vitest.config.mjs`. No config change.
  - `tests/renderer/LazyView.test.jsx` runs in the `renderer` project (jsdom, Swedish locale).
  - `tests/main/bundleSize.test.js` runs in the `main` project (node).
- **During the TDD loop, run one file at a time:**
  ```bash
  npx vitest run tests/renderer/LazyView.test.jsx
  npx vitest run tests/main/bundleSize.test.js
  ```
- **What `LazyView` is tested with:** loaders are plain functions that return promises the test controls (resolve or reject when it chooses). They are counted with `vi.fn`. There are no real dynamic imports and no module mocks. Assertions use `findByTestId`, `view-loading` and `view-load-error`, and the visible text from the `sv.json` keys.
- **Cases:** a happy path (loading, then the view); the second open does not load again; a load failure; Try again succeeding; a sibling unaffected by the failure.
- **Bundle size:** the test reads only file sizes under `out/renderer/assets/`. It is skipped when that folder is missing, so it passes without a build. It is red against a build of today's code.
- **Existing tests:** the renderer tests for `ProjectView` and `IntentDetail` run once after Step 5. Only waits may be added (`findBy…`), and no assertion changes.
- **Then, once:** the built-app end-to-end tests (`tests/e2e`), and the full suite (`npx vitest run tests/ --coverage`) before Build and Test is approved.
- **Coverage:** `LazyView.jsx` is new code under the 80% floor and is covered by its own test file.
