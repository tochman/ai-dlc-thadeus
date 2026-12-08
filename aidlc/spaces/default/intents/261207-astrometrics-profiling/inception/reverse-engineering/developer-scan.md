# Developer Code Scan: Astrometrics (US-0428)

Focused scan of the Astrometrics (Pulse) area at `eaa7f031`. Nothing was run: no tests, builds, perf runs or the app. Line numbers are from that commit.

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - src/renderer/pulse/scene.js
  - src/renderer/PulseView.jsx
  - src/main/pulse.js
  - src/main/opencodeActivity.js
  - src/main/teamActivity.js
  - scripts/perf.mjs
- **Skimmed only**:
  - src/main/ipc.js (pulse hub wiring `:646-661`, `pulse:list` `:1532`, opencode poll `:146-155`, `:1220-1235`)
  - src/main/watcher.js (`watchProjectFiles`, `gitIgnored`, `gitIgnores` `:106-160`)
  - src/preload/index.js (`pulse` member `:132`)
  - src/main/index.js (`THADEUS_PERF_HIDDEN` `:41`, `:81`)
  - src/renderer/pulse/vendor/ (listing; `components/ring.js` `draw`/`flash`, `components/canvas.js` `offscreen`)
  - package.json (`perf` script)
  - docs/perf/ (listing only)
  - tests/main/, tests/renderer/ (file names only)
- **Left out**: node_modules/, out/, dist/, coverage/, tests/.tmp/, lock files, AI-DLC's own install and workspace (.claude/, aidlc/ and the rest).

### Packages Found
- thadeus — Electron desktop app — JavaScript/JSX — one package; Astrometrics is a renderer view (`PulseView.jsx` + `pulse/scene.js` + vendored `pulse/vendor/`) fed by the main-process Pulse hub (`pulse.js`).

### Build System
- **Type**: npm + electron-vite.
- **Config Files**: package.json (`perf`: `electron-vite build && node scripts/perf.mjs`).
- **Build Dependencies**: `scripts/perf.mjs` needs the built `out/main/index.js`, `@playwright/test` (`_electron`), `scripts/perf-lib.mjs`, `tests/e2e/standInTools.js`.

### APIs Discovered
- IPC — `pulse:list` (invoke, `ipc.js:1532`) and `pulse:changed` (push, `ipc.js:658`); bridge `window.bridge.pulse.{list, onChanged}`.
- Internal — `createPulseStore` (`add`, `setAgents`, `snapshot`), `createPulseHub` (`touch`, `setAgents`, `setActive`, `fileChange`, `list`, `drop`, `close`), `wirePulse`, `pulsePaths`; `opencodeActivityEvents`; `scene.js` exports about 40 functions (`buildScene`, `drawFrame`, `isSettled`, `hitTest`, `readouts` and others).
- `teamActivity.js` is US-1201 team collaboration (machines, collisions, PR comments). It has no part in Astrometrics.

### Frameworks & Libraries
- Canvas 2D (browser), React 19 hooks, vendored pretty-events drawing code (MIT), chokidar 4 (file observer), Playwright `_electron` (perf only).

### Test Coverage
- **Test Directories**: tests/main (`pulse.test.js`, `pulseObserver.test.js`, `agentAdaptersPulse.test.js`, `opencodeActivity.test.js`, `teamActivity.test.js`, `perfLib.test.js`), tests/renderer (`PulseView.test.jsx`, `pulseScene.test.jsx`). Names only, not opened.
- **Test Frameworks**: vitest; jsdom has no canvas layout, so drawing cost is never measured by unit tests.
- **Coverage Config**: present (`vitest.config.mjs`); `perf.mjs` says it is not unit-tested.

### Code Quality Indicators
- **Linting**: ESLint and Prettier (repo config).
- **CI/CD**: `perf` is not run in CI (not in `release.yml` per the store).
- **Documentation**: story-tagged header comments throughout; many `ponytail:` notes name their own ceilings.

### Technical Debt Signals

Renderer, per frame (motion on, 30 fps cap `FRAME_MS = 33`, `PulseView.jsx:52`):
- The loop never settles while any agent is active: `busy()` returns true for `a.active` (`scene.js:1174`), so a long agent turn keeps 30 fps drawing even when nothing moves but the sphere pulse.
- Heavy `shadowBlur` use: every file mark (`drawMarks`, `:635-638`, up to 200 marks, 400 in the perf feed), every asteroid tail dot and rock (`:1996`, `:2005`, 6 blurred fills per touch in the last 1.5 s), every bolt segment (`strokeBolt` root segments `:1566-1572`, about 12 segments x 2 strokes, plus forks, tip and leader), and every sphere name glyph (`:1058` with `save/transform/fillText/restore` per character, `:1076-1083`).
- Gradients created per frame: about 6 per sphere (`drawSphere`), about 34 blobs per bolt (`strokeBolt` `:1530-1538`), halo per struck mark. Up to `FLASH_CAP = 8` bolts, each with an even-odd clip (`:1859-1869`), and `boltPath` rebuilt each frame (64 points + forks).
- Per-sphere CPU math each frame: `sphereNet` runs `fbm` for 42 nodes x 2 offsets x 2 calls x 3 octaves (`:791-800`), plus 36 edge pieces of `fbm`, plus `measureText` per glyph at 100 px (`:1072`) without a cache.
- Per frame over all files: `drawMarks`, `busy()` (`hitGlow` over all files, `:1177`), `drawFileNames` filter + sort + up to 24 `fileLabel` calls whose cut loop calls `measureText` once per removed character (`:648-652`).
- Flat ring (pitch 0 and yaw 0): `paintRing` draws the ring texture with `shadowBlur = 18` every frame (`:1272-1278`). Tilted (the default tilt is 15/-5) is cached, but the cache key holds tilt and zoom (`:1254`), so every drag or zoom frame allocates a new offscreen canvas of about `(2 x half x dpr)^2` px and re-stamps 192 clipped triangles (`:1258-1265`, `:1286-1293`).

Renderer, per snapshot and per pointer event:
- Each `pulse:changed` replaces `snap`; `focusedSnap` and `buildScene` rerun over every touch (up to 5,000: map, sort, two maps, a flash list sort, `scene.js:143-205`); the draw effect (deps `[scene, themes, geo, dpr]`, `PulseView.jsx:280-342`) tears down and restarts the loop and draws a frame at once.
- `readouts()` walks every touch on every render (`PulseView.jsx:435`).
- Every `pointermove` calls `setHover(at(e))` with a new object (`:402`), so the whole view re-renders on every move and `tip` (deps include `hover`) filters all touches again (`:176-197`); `hitTest` scans all files (`scene.js:466-469`).
- A `MutationObserver` on `document.documentElement` with `subtree: true` (`PulseView.jsx:267-268`) runs `getBoundingClientRect` (forced layout) for every DOM change anywhere, such as xterm output in the terminal.

Main process and IPC:
- `store.add` is O(touches + files) per touch: it filters all touches (`pulse.js:29`) and walks all files (`:36`). A burst (a checkout, a build writing many unignored files) is quadratic up to 5,000 x 5,000.
- `snapshot` counts touches per agent with a full reduce per agent (`:45`) and copies up to 5,000 touches into every push.
- The hub pushes the whole snapshot (all touches, files, agents) at most every 2 s (`PUSH_MS`) whenever anything changed, to the project's window, whether or not Astrometrics is open (`ipc.js:656-659`; `setActive` starts on project open, `:1220`). The structured clone is paid in both processes.
- The file observer runs one `git check-ignore` process per changed file (`watcher.js:119`, ponytail-marked).
- opencode activity is re-read every 10 s per project (`ipc.js:1224`); `opencodeActivityEvents` re-maps every stored message and part each time (`opencodeActivity.js:49-79`) and calls `pulsePaths` per tool call. Ingest is deduplicated downstream (comment `:154`).

Measurement (`scripts/perf.mjs`):
- Frame time is JS only: from the first `clearRect` to the microtask after the frame callback (`:183-196`). GPU raster of blur, gradients and composite happens in the GPU process and is not in it.
- `pulseRendererCpu` sums only `type === 'Tab'` metrics (`:169`): the GPU process and the main process are not sampled during the Astrometrics scenario.
- `feedPulse` replaces `pulse:list` and pushes synthetic snapshots (`:94-102`), so the real hub (`store.add`, `snapshot`, watcher, `git check-ignore`) is never exercised; synthetic marks are not grouped by folder (400 marks, while the hub caps at `GROUP_LIMIT = 200` before grouping).
- The window is hidden (`THADEUS_PERF_HIDDEN`) with throttling switches off; a hidden or occluded window may skip compositing, so presentation cost can be missing.
- Scenarios last 10 s (LIGHT) and 15 s (HEAVY): long-session growth (map sizes, `SEEN`/`SHOWN`, `netCache`, the hub over hours) cannot show. One device scale per run (`--scale`, default 2).
- The heavy run's pointer script dispatches synthetic events every 16 ms, so it does measure the hover re-render path.

## Handoff Summary
- **Intent-relevant finding**: The likeliest real costs are outside what `perf.mjs` measures. Per frame, the canvas does many `shadowBlur` draws and new gradients (marks, asteroids, bolts, per-glyph sphere names; `scene.js:635`, `:1996-2005`, `:1566`, `:1058-1083`), whose raster cost lands in the GPU process, which the script does not sample (`perf.mjs:169`); and the loop never settles while an agent is active (`scene.js:1174`). On the CPU side, every snapshot rebuilds the scene over up to 5,000 touches (`scene.js:143`), every pointer move re-renders the view and re-filters touches (`PulseView.jsx:176`, `:402`), and a document-wide `MutationObserver` forces layout on every terminal DOM change (`PulseView.jsx:267`). Main-side `store.add` is quadratic in a burst (`pulse.js:29`, `:36`) and the full snapshot is pushed every 2 s even with the view closed (`ipc.js:656`); the perf feed bypasses all of that (`perf.mjs:94`).
- **Risks / follow-up**: Profiling needs the GPU process and main process CPU, a visible (or at least composited) window, the real hub fed by real or replayed touches, and a run long enough to show growth. `teamActivity.js` is not part of Astrometrics. Unit tests in jsdom cannot show drawing cost. Findings are from reading only; none is measured.
