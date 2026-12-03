# Integration Test Instructions: US-1307

Key boundaries (Standard strategy), all run in Node or jsdom by vitest:

- git → aiShare: `mergedPrLog` format with author e-mail and name, parsed by `parseMergedPrs` (`tests/main/git.test.js`, `tests/main/aiShare.test.js`).
- IPC: `project:teamInsights` returns `{rows, me, perPerson}`, `perPerson: false` without the setting, and writes nothing (`tests/main/ipc.test.js`, `tests/main/teamInsights.test.js`).
- Settings → view: `teamPerPerson` in Project settings shows or hides the Person pill (`tests/renderer/TeamInsights.test.jsx`, jsdom).
- i18n: same keys in sv and en (`tests/main/i18nKeys.test.js`).

Run: `npx vitest run tests/ --coverage` (whole suite; floor 80 % lines, v8, `vitest.config.mjs`).
