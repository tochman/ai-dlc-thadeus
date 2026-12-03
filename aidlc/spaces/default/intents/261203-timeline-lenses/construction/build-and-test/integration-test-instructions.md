# Integration Test Instructions: Timeline lenses (US-0307)

The boundaries this change crosses, and the tests that cover them:

- **Renderer ↔ settings (IPC)**: `tests/renderer/Timeline.test.jsx` mocks `getSettings`/`setSettings` and checks the lens is read, saved as `{timelineLens}`, and that a failed read falls back to Timeline. `tests/main/settings.test.js` checks `sanitize()` keeps a valid lens and drops an unknown one.
- **Grouping ↔ real audit data**: `tests/main/eventGroups.test.js` runs `groupEvents` on the real `261119-spec-kit-framework` audit (NFR1, under 100 ms).
- **Locales**: `tests/main/i18nKeys.test.js` checks sv and en carry the same keys.

Run: `npx vitest run --project main tests/main/eventGroups.test.js tests/main/settings.test.js tests/main/i18nKeys.test.js` and `npx vitest run --project renderer tests/renderer/Timeline.test.jsx`.

Not covered here: the look of the LCARS switch in the running app (jsdom only). The built-app Playwright tests run in CI on the pull request.
