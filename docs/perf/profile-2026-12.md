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

## US-0430: before

Hidden runs, production build, commit 113dbac3, MacBookPro15,1. Scenarios from `node scripts/perf.mjs --only <scenario> [--profile]`: `astrometrics-heavy` (fixture, three runs), `bridge-shown` (the test fixture's in-flight intent with live tokens), `view-switch` and `watcher-handles` (`--project .`), `free-flight` (200 free sessions over 40 commits, a GitHub origin).

| Area | Figure | Before | What the profile showed |
|---|---|---|---|
| Astrometrics | heavy frame median / p95 | 10.4 / 21.3 ms | Renderer: `drawImage` 9.0%, garbage collector 2.5% (not the 15.6% of US-0429; the per-frame allocation is no longer the main cost). |
| | renderer CPU per frame | 6.18 ms | |
| Bridge shown | CPU, all / renderer / GPU / main | 6.32 / 2.04 / 3.87 / 0.41% | 29 endless animations: `lcars-glow-steel` (animated `filter`), `token-wave-flow` (animated `stroke-dashoffset`), `lcars-pulse`. The cost is on the GPU (repaint every frame). |
| View switch | Cost / Intents, click to paint | 83.7 / 44.5 ms | Cost: `project:savings` 255 ms in main per switch (audit events and transcripts read again: `mergeParsed`, `loadAuditEvents`, `stageAttempts`). Intents: no IPC at all on the switch; the time is the renderer's own. |
| Watchers | `FSEventWrap` handles | 4,500 | Chokidar's one handle per folder in the other watchers. |
| Free flight | list on show / reload | 5,039 / 4,361 ms | Main: `spawn` 76.5%. One `git log` per session (200) and one `gh api` per reload. |
| | detail, gh calls per reload, main heap | 59 ms, 1, 10.4 MB | |

## US-0430: after

Same machine and scenarios, production build, uncommitted tree on `feat/US-0430`. The person's own THADEUS app was running (load average about 4), so timings are noisier than before.

| Area | Figure | Before | After | Fix |
|---|---|---|---|---|
| Astrometrics | heavy frame median / p95 | 10.4 / 21.3 ms | 10.0 / 17.6 ms | Gradients, ray directions, sphere nets and `towardWhite` cached; the settled layout reused; old resting marks stamped as one layer (`scene.js`). `drawImage` 9.0% → 6.9% of the renderer. |
| | renderer CPU per frame | 6.18 ms | 5.58 ms | |
| Bridge shown | CPU, all / renderer / GPU / main | 6.32 / 2.04 / 3.87 / 0.41% | 1.83 / 0.53 / 1.24 / 0.02% | Endless glows fade a fixed shadow by opacity; the token wave moves a band by transform (`theme.css`). Look checked by screenshot. |
| View switch | Cost / Intents, click to paint | 83.7 / 44.5 ms | 26.6 / 28.4 ms (runs 22-31) | Cost kept mounted and frozen while hidden; kept views hidden by `content-visibility`; intent rows `content-visibility: auto`; merged audit timeline, stage runs, transcripts and opencode messages cached. Still above the 21 ms target: the rest is style, layout and paint of the shown view. |
| Watchers | `FSEventWrap` handles | 4,500 | 12 | One recursive `fs.watch` per watcher on macOS (`watchRecursive`). |
| Free flight | list on show / reload | 5,039 / 4,361 ms | 27 / 25 ms | Commit ranges cached; git asked 8 at a time on a first load; merged pull requests once a minute. |
| | detail, gh calls per reload, main heap | 59 ms, 1, 10.4 MB | 73 ms, 0, 9.6 MB | Detail is bimodal (63-74 ms, sometimes about 510 ms); cause open. |

## US-0430: FR3.2 revision (view switch)

Same machine, `node scripts/perf.mjs --only view-switch --project .`, hidden, production build. `--profile` now also prints Blink's style and layout time per switch and the page's node count (`Performance.getMetrics`).

**What made the pages heavy (Step 17).** JavaScript was under 1 ms per switch. A trace of one switch showed one style recalculation of 6-10 ms, then about 1 ms layout and 3-4 ms paint. Only 188-615 elements were restyled, but the document held 20,100 nodes, 5,095 of them elements. Of the Cost view's 3,320 elements, 1,800 were options: each of the 7 "Not linked to a story" pickers listed all 253 stories. The browser restyles them on every switch, also while Cost is hidden, which slowed Intents too. The charts and tables under the fold (1,382 elements) were also styled and painted on every switch. Tried and ruled out as causes: `:has()` rules (about 1 ms), the entrance animations (no gain when removed), the intent rows (already `content-visibility: auto`).

**Fix (Step 18).** A picker draws its story options only when it is pressed or focused (`StoryPicker`, `StoryCost.jsx`); closed, it shows the same placeholder. The Cost charts and tables use `content-visibility: auto` with `contain-intrinsic-size: auto 400px` (`theme.css`). Nodes went from 20,100 to 5,944, style per switch to Cost from 7-8 to 4-5 ms.

| Figure | Before (3 runs) | After (3 x 3 runs) |
|---|---|---|
| Switch to Cost, median | 21.3 ms | 16.4 / 16.5 / 16.9 ms |
| Switch to Intents, median | 22.1 ms | 20.6 / 20.8 / 20.5 ms |

The brief's starting point (26.6 / 28.4 ms) was measured under heavier load; the "before" above is the same tree re-measured just before the change. Intents is under 21 ms by a small margin; its switch is now mostly the one paint frame (Blink style 7.5 ms). Visible change: none in the content. Until a chart or table under the fold has been drawn once, the scroll bar uses the 400 px estimate, so the thumb is a little shorter (`design/view-switch/`).
