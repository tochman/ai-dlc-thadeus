# Integration Test Instructions: US-1306

The key boundaries are tested with fixtures, never the real `~/.claude` folder, a real repository or the network.

| Boundary | Test | What it proves |
|---|---|---|
| git ↔ reader | `tests/main/git.test.js`, `tests/main/aiShare.test.js` | `mergedPrLog` and `catFileBatch` through injected exec feed `loadAiShare` |
| transcripts and opencode ↔ reader | `tests/main/aiShare.test.js` | `claudeWrites` and `opencodeWrites` from fixture lines and events; paths outside the project ignored |
| cache ↔ reader | `tests/main/aiShare.test.js` | only new merge shas are worked out (FR7); a broken cache reads as empty |
| IPC ↔ settings | `tests/main/ipc.test.js` | `project:aiShare` returns `{ off: true }` and reads nothing while off |
| renderer ↔ bridge | `tests/renderer/{StoryCost,FeaturesView,VelocityView,ProjectSettingsView}.test.jsx` | views show the off line, the split, the PR list and the Velocity section |
| write allowlist | `tests/main/fileWrite.test.js` | `aiShare.js` writes only `.thadeus/ai-share.json` |

Run them by path:

```
npx vitest run tests/main/aiShare.test.js tests/main/aiShareParser.test.js tests/main/git.test.js tests/main/ipc.test.js tests/main/fileWrite.test.js
npx vitest run tests/renderer/StoryCost.test.jsx tests/renderer/FeaturesView.test.jsx tests/renderer/VelocityView.test.jsx tests/renderer/ProjectSettingsView.test.jsx
```

The renderer tests run in jsdom, not a real browser. The built-app Playwright tests run in CI.
