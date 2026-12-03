# Test results: US-0425

Run on feat/US-0425, 2026-12-03.

| Check | Command | Result |
|---|---|---|
| Full suite | `npx vitest run tests/ --coverage` | 233/233 files, 3716 passed, 1 skipped, exit 0 |
| Line coverage | same run (v8) | 95.29% overall (floor 80%); `scene.js` 100%, `PulseView.jsx` 99.15% |
| Scoped run | `npx vitest run tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx` | 124 passed |
| ESLint | touched files | clean |
| Prettier | touched files | "All matched files use Prettier code style!" |
| Build | `npx electron-vite build` | main, preload and renderer built |
| Traceability | `aidlc engine sensor-traceability --stage build-and-test` | pass, nothing uncovered |

`origin/main` has moved by four commits since the branch was made, all `.thadeus` syncs and a docs update for US-0425, with no code. No other story is in progress, so main is merged in when the pull request is opened.

The renderer tests run in jsdom with a recording canvas, not a real browser. The glow has not been looked at in the running app.
