# Profile, December 2026 (US-0429 FR1, FR2.5)

Hidden runs on macOS, production build, against this repository (`--project .`, a temp clone without origin). Profiles and heap snapshots come from `node scripts/perf.mjs --project . --profile` and are written to `.traces/`.

## Top costs before any fix

| # | Where | What the profile showed |
|---|---|---|
| 1 | Main process, project watcher | 6,125 `FSEventWrap` handles in the main heap: chokidar opens one FSEvents watch per folder. Watcher churn (1,420 file writes): main CPU 1.08%, main memory 387 MB. |
| 2 | Main process, audit cache | 32 MB of the main heap in 265 whole audit-shard texts, kept alive by sliced strings in the parsed events. |
| 3 | Renderer, Astrometrics | Garbage collector 15.6% and `drawImage` 8.9% of renderer time; every bolt path rebuilt and restroked each frame. |
| 4 | Renderer and GPU, Bridge idle | Endless CSS animations at idle: `lcars-glow-steel` (animated drop-shadow filter on `.token-seg`), `token-wave-flow`, `lcars-pulse`. Idle CPU 6.4% on Bridge (GPU 3.7, renderer 2.2, main 0.5). |
| 5 | Main process, view switch | Process spawning when Cost, Velocity and GitHub open. Switch to Cost 73.9 ms, Intents 42.8 ms, the others 11 to 20 ms. |

Hour soak (`--soak 3600`, idle on the GitHub arm, before fixes): memory grew 1.9 MB over the hour to 476 MB in total; idle CPU 0.05%; startup 418 ms; view switch median 16 ms, p95 75 ms; light frame median 7.4 ms, p95 12.6 ms.

## Fixes, before and after

| Fix | Figure | Before | After |
|---|---|---|---|
| 1. Recursive `fs.watch` on macOS (`src/main/watcher.js`) | churn main CPU | 1.08% | 0.42% |
| | churn main memory | 387 MB | 324 MB |
| | `FSEventWrap` handles at idle | 6,125 | 4,430 |
| 2. Copy audit fields out of the shard text (`src/main/parsers/audit.js`) | strings over 100 KB in the main heap | 265, 32 MB | 4, 4.5 MB |
| 3. Cached bolt layers and front-node path (`src/renderer/pulse/scene.js`) | heavy frame median / p95 | 9.7 / 18.6 ms | 9.9 / 24.9 ms |
| | heavy renderer CPU per frame | 5.66 ms | 5.81 ms |
| 4. Animations paused while hidden (`src/renderer/pauseWhenHidden.js`, `theme.css`) | Bridge idle CPU, hidden (`--only bridge-hidden`) | 6.8% | 0.63% |
| | Bridge idle CPU, shown (look unchanged) | 6.22% | 6.17% |

Total memory after the fixes, idle on Bridge: 433 MB (main 238, renderer 195).

## Still open

- Fix 3 shows no gain in the heavy scenario: frame time stays within run-to-run noise. The bolt is not the dominating cost there.
- Cost 4 (Bridge idle animations): by the person's decision they pause only while the window is hidden or minimised; shown, the LCARS look and its cost stay. The hidden figure emulates `document.hidden` in the page, since the perf window cannot report hidden; a really minimised window is also throttled by Chromium itself.
- The remaining 4,430 `FSEventWrap` handles belong to the app's other chokidar watchers, not the project watcher.
- Cost 5 (switch to Cost 67.5 ms after, Intents 40 ms) is not changed.
