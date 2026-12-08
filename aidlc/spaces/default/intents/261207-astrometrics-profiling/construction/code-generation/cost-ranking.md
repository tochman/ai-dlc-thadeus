# Cost ranking: US-0428 Astrometrics

## Before figures (Step 10, NFR2)

`PERF_RUNS=3 npm run perf -- --only astrometrics-heavy --scale=2`, commit 1cd05171 plus the uncommitted Part A tools, 2026-12-07. Hidden window, 1500x950 css px, devicePixelRatio 2.

| | median | p95 | screen CPU | GPU CPU | CPU ms/frame | frames/s |
|---|---|---|---|---|---|---|
| Before (median of 3 runs) | 7 ms | 14.3 ms | 7.05% | 7.7% | 5.69 | 11.4 |

Run 1 was slower (p95 27.4 ms), likely warm-up. In the hidden window, p95 is already under the 33 ms of NFR1, so the slowness the person sees may live in the visible window, the GPU compositing, or the main process; the trace (Step 8) decides.

## Idle loop (Step 9, FR5)

The person answered yes on 2026-12-07: the 30 fps loop slows down while nothing changes and picks up again on new activity or pointer movement. Built as its own Red/Green pair in Part B.

## Ranked costs (Step 8, FR2)

Trace `.traces/astrometrics-20261207-215031.json` (Perfetto protobuf, 226 s), visible dev app. Counted over the 130 s where Astrometrics was active (trace seconds 10-90 and 170-220; 120-165 s is near idle). Shares are of the named thread's busy time in that window.

Frames: canvas frames (canvas raster sent from the renderer main thread) come every 33.9 ms median, **95.6 ms p95**. `BeginMainFrame` lasts 2.6 ms median, 6.8 ms p95 (max 193 ms). The display swaps every 16.7 ms median, 41.1 ms p95, with one 3.85 s swap stall. The hidden-window p95 (14.3 ms) does not show this: the cost is in the GPU process.

Busy time per main thread in the window: GPU main 61% wall (25% CPU), renderer main 19% (17% CPU), browser main 15% (13.5% CPU).

| Rank | Cost | Share | Process | Code line |
|---|---|---|---|---|
| 1 | GPU waits for Metal: `ApplyBackpressure::Metal` + `WaitForCommandsToBeScheduled::Dawn` (35.8 s). The GPU itself is full, mostly fill work: blurred shadows and `lighter` blending over the whole canvas at device scale 2 | 45% of GPU main | GPU | `scene.js:2060` `drawFrame` (whole canvas each frame); `shadowBlur` at `scene.js:636` (marks), `:1058` (sphere labels), `:1273` (ring), `:1485`, `:1541`, `:1568`, `:1575`, `:1600` (bolts), `:1996`, `:2005` (asteroids); `lighter` at `:614`, `:922`, `:1512`, `:1898`, `:1962` |
| 2 | Canvas draw list replayed on the GPU: `DoRasterCHROMIUM::Deserializing` + `DoEndRasterCHROMIUM::Flush` (22.0 s, 4,530 frames, p95 14.6 ms, max 97 ms). Grows with the number of draw calls per frame | 28% of GPU main | GPU | `scene.js:2060` `drawFrame`; per-glyph `save`/`fillText` in `drawSphere` `scene.js:1078-1081` and `drawFileNames` `scene.js:669-675` |
| 3 | Frame JavaScript: `v8.callFunction` self time (11.6 s), mostly the 30 fps tick. Spheres are fitted and placed again every frame | 46% of renderer main | Renderer | `PulseView.jsx:320-328` `tick` → `PulseView.jsx:298` `frame` → `scene.js:2083-2087` (`cloudSpheres`, `fitSphere`, `placeCloud`, `floatSpheres`) |
| 4 | DOM style, layout and paint next to the canvas: `recalcStyle`, `Paint`, `PaintArtifactCompositor`, `performLayout` (4.1 s) | 16% of renderer main | Renderer | `PulseView.jsx` (the DOM around the canvas); the trace names no line |
| 5 | Message serialization: `SerializedScriptValueFactory::create` (55,854 calls, about 430/s, 0.4 s) and mojo receive (1.3 s) | 7% of renderer main | Renderer | not named in the trace (IPC from the renderer) |

The trace has no JavaScript samples: the `disabled-by-default-v8.cpu_profiler` category was off and no `FunctionCall` events were recorded. The code lines for ranks 1-3 come from what runs inside the measured events, not from sampled lines. The rAF requests come from scripted `requestAnimationFrame` (12,860), which is the `tick` loop.

## Fixes and after figures (Part B, NFR2)

All runs: `PERF_RUNS=3 npm run perf -- --only <scenario> --scale=2`, hidden window, medians of 3, 2026-12-07. The machine was busier than at Step 10, so each fix is compared with a back-to-back run that has the fix off ("A/B").

| Heavy scenario | median | p95 | screen CPU | GPU CPU | CPU ms/frame | frames/s |
|---|---|---|---|---|---|---|
| Before (Step 10) | 7 ms | 14.3 ms | 7.05% | 7.7% | 5.69 | 11.4 |
| A/B: sprites off | 8.3 ms | 18 ms | 7.29% | 7.28% | 6.28 | 12.2 |
| Fix 1+2: sprites on (bounded caches) | 8 ms | 17.6 ms | 7.53% | 7.42% | 5.82 | 12.4 |
| Option 3: effects layer on | 17.6 ms | 85.1 ms | 7.41% | 7.27% | 5.05 | 15.1 |

| Quiet scenario (new, FR5) | median | p95 | screen CPU | GPU CPU | CPU ms/frame | frames/s |
|---|---|---|---|---|---|---|
| Before FR5 | 2.1 ms | 2.9 ms | 0.6% | 0.84% | 0.93 | 6.4 |
| After FR5 | 2 ms | 3 ms | 0.58% | 0.89% | 0.81 | 6.6 |

**Fix 1+2, sprites (ranks 1 and 2).** Sphere names and resting file marks are painted once, glow included, into small cached sprites and stamped each frame (`drawFrame` option `sprites`, on in `PulseView`). Per frame the screen canvas gets no blurred draw for them: the renderer test counts 0 blurred draws against 1 per resting mark plus 1 per name, and 4 calls per glyph become 1 stamp per name. A name is drawn directly while a drag or zoom changes it every frame, and cached once it has held for 200 ms (the first try rebuilt sprites every frame and made p95 worse). **NFR2 is not met in the hidden window**: the figures equal the A/B run within noise, because the hidden window does not show the GPU fill the trace measured (see Step 8). Kept, as the brief says, because the trace ranks this cost first and the draw-call count shows the cut. It needs a visible-window trace to confirm.

**FR5, idle loop.** The loop stops after `IDLE_MS` (10 s) with no new snapshot or pointer movement, even while an agent is active, and starts again on either. It is pinned by two `PulseView` tests. The new `astrometrics-quiet` scenario cannot show it: in the hidden window the loop already ran at about 6.6 frames/s and below 1% CPU before the change.

**Option 3, effects at device scale 1.** Built and tested (`drawFrame` option `lowFx`), but **off** in `PulseView`. Frame time went up (median 8 to 17.6 ms, p95 17.6 to 85 ms) while CPU per frame went down. So each stamp of the layer waits on a GPU flush; it does not do more work. Reverted in the view as NFR2 requires. The switch stays for a try with a visible-window trace.

**Option 4, stacked canvases: not built.** The ring is already one cached `drawImage` per frame, so a static ring canvas would save one textured quad. The compositor would then blend one more full-size layer every frame. The effects must sit both under and over the spheres, which needs three or more stacked canvases, and their additive light would need `mix-blend-mode: plus-lighter` across elements, an extra compositing pass. Hit-testing would keep working (it is pure geometry on the pointer position), but the main canvas would still redraw spheres and marks every frame. Option 3's result also shows that moving pixels between surfaces costs more than it saves here. No clear gain beyond fixes 1-3.

**Not fixed.** Rank 3 (sphere fitting and placing each frame) and rank 4 (DOM style and layout): NFR1 already holds, and FR5 stops this JavaScript once the view is idle. The trace names no line for rank 4.

**NFR1:** the heavy scenario at scale 2 shows p95 17.6 ms with the shipped settings (sprites on, `lowFx` off), at or below 33 ms.

## For US-0429 (main-process costs, FR3)

- Browser main thread: 20.0 s wall and 17.6 s CPU in the 130 s window (15% wall, 13.5% of one core). At idle (120-165 s) it drops to about 1%, so the cost follows Astrometrics activity.
- 90% of it is Node event-loop work (`WakeupMainThread@shell/common/node_bindings.cc:1183`, 38,513 tasks): main-process JavaScript such as IPC handlers, watchers and timers. V8 GC adds 1.0 s.
- The trace cannot name the main-process lines because it holds no JavaScript samples. US-0429 needs a main-process `--cpu-prof` run, or a trace with `disabled-by-default-v8.cpu_profiler` on.

## Main process under agent load (2026-12-07 test)

**Setup.** Dev app 23:15:10 to about 23:28:40, Astrometrics in front. Three agents made about 180 Write/Read/Edit/rm tool calls from about 23:16:30 to 23:19:40. Sampler: main process 124% CPU on average (peak 334%), GPU 52%, renderer 42%, app RSS 917 MB to 2.8 GB.

**Coverage.** Trace `.traces/astrometrics-20261207-232840.json` (Perfetto protobuf, 7.5 M packets) spans 254 s: 23:15:10 to 23:19:25 (monotonic clock mapped to wall time through the machine's uptime). The buffer filled and stopped; it did not wrap. 175 s of the 190 s agent window are in it; the last 15 s and the 9 minutes until quit are not. V8 samples run at about 5 kHz for both the browser (1.27 M samples) and the renderer (1.33 M).

**Main thread.** In the window it was busy 58% of wall time (102 s of 175 s), 80-94% in most 10 s slices once the agents ran (4-8% before they started). `RunTask` 54,645 (312/s); 9 mojo messages/s in from the renderer; GC 9.2 s. The rest of the 124% is the thread pool (file reads) and the `git` child processes. IPC payload sizes are not in the trace.

| Rank | Function | `file:line` | Share of main-thread busy | Trigger |
|---|---|---|---|---|
| 1 | `loadAuditEvents` → `mergeAudits` → `parseAudit` → `parseBlock` (line regexes `^\*\*(.+?)\*\*:`, `\r?\n`, `^##`) plus the file reads | `src/main/projectService.js:215`, `src/main/parsers/audit.js:9,32,53` | 32% parse + 9% read/decode = **about 41%** | `project:cost` (`src/main/ipc.js:1367`) → `loadCrossMachineCost` (`projectService.js:397`) re-reads **all 133 intents' audits (8.2 MB)** on every call: 157 calls in 175 s (0.9/s, about 190 ms CPU each) |
| 2 | Rest of the cost refresh: `addRework`/`stageAttempts`, `readSnapshots` JSON parse of the 727 KB `.thadeus/usage` snapshot and the ledger (`readJsonSafe`), `writeSnapshot` | `projectService.js:488`, `src/main/usageSnapshot.js:56,72`, `src/main/projectAccess.js:41` | **about 15%** | Same call. Every audit `.md` write sets `costChanged` (`src/main/watcher.js:299`); the renderer reloads cost (`src/renderer/useProject.js:125`). `writeSnapshot` then rewrites `.thadeus/usage/*.json`, whose watcher (`watcher.js:277`) sets `costChanged` again: a feedback loop |
| 3 | chokidar directory rescans (`readdirp._read`, `filterPath`, `path.relative/resolve`, `lstat`) and the `ignored` callback | `src/main/watcher.js:151` (project watch for Pulse) | **about 15%** | 281 rescans in 175 s (1.6/s) as agents write files across the repo |
| 4 | `git check-ignore` spawned per changed file (`spawn` self 5.7 s) | `src/main/watcher.js:119`, `:156` | **about 6%** | Each chokidar add/change/unlink |
| 5 | Garbage collection (706 scavenges, 18 major) | - | **9%** | The garbage of ranks 1-2: 8.2 MB of text split into lines and regex matches per call |

Renderer (briefly): JavaScript busy only 23%, mostly React dev-mode rendering (`IntentList.jsx:271` re-renders 2%), the Pulse frame 3%. Its main thread loses about 50 s to GPU backpressure (`CommandBufferProxyImpl::WaitForToken` in `FinalizeFrame`), and 899 invoke replies (5/s) take 3.9 s to receive, which points at large reply payloads (the cost summary for 133 intents).

**Memory hints.** Main: 4 scavenges/s and about 9 MB of file buffers allocated per cost refresh (`allocUnsafeSlow` in `readFileHandle`, external memory that young GC does not reclaim quickly); the trace holds no browser heap counter, so main-process growth is not measured directly. Renderer JS heap 34 MB to 110 MB, DOM listeners 567 to 5,264 at the end of the trace. Neither explains 1.9 GB of RSS growth by itself; GPU process memory (canvas, sprites) is not in the trace.

**Proposed fixes, at the cause.**
1. Parse each audit file once: cache events per file by `mtime`+`size` in `loadAuditEvents`, and parse only the appended tail when the file grew. Closed intents then cost nothing; the active one costs one block. Small (half a day).
2. Break the loop and coalesce: ignore the app's own snapshot file in the usage watcher (or skip the change when `writeSnapshot` wrote it), and throttle `project:cost` to at most one run in flight plus one trailing run (for example every 5 s while agents run). Small.
3. Pulse watcher: watch with `ignored` built once from git's list as a prefix check instead of re-joining path parts per call, and replace the per-file `git check-ignore` with one long-running `git check-ignore --stdin` (its own `ponytail:` note names this ceiling). Medium (one day).
4. Send the renderer a cost delta or only the visible intents' rows instead of the full 133-intent summary. Medium; do after 1-2 and re-measure.
5. Memory: re-measure after 1-2 with a main-process heap snapshot (`--inspect`), and a trace with `disabled-by-default-memory-infra` for GPU memory. Small.

## Remaining slow moments (2026-12-08 trace)

**Coverage.** `.traces/astrometrics-20261208-015814.json` holds 223 s (about 01:52:50 to 01:56:33) before the buffer filled. Astrometrics drew its first canvas frame at 91 s (01:54:21), so the whole agent window (95-210 s) is in it. JS samples on for main and renderer; dev build (React DEV frames), so renderer JS is inflated.

**1. Renderer frame gaps come from the GPU, not JS.** The canvas made 19 frames/s for the first 10 s, then **1-7 frames/s** for the rest of the agent window (12/s again at 210 s). The two worst gaps, 4.65 s (122 s) and 6.90 s (174 s), are `CanvasRenderingContext2D::FinalizeFrame` → `SharedContextRateLimiter::Tick` → GPU backpressure (`WaitForToken`, `RasterImplementation::Finish`): 11.5 s of renderer main lost. The GPU main thread is about 100% busy from 95 to 210 s: canvas raster `DoEndRasterCHROMIUM::Flush` 52 s (single flushes 1-4 s, Graphite `ForceSubmit` up to 2.1 s), `DoRasterCHROMIUM::Deserializing` 26 s (up to 1.85 s), `SwapBuffers` waiting on Dawn 29 s. At the same time the GPU process's `SharedContextState` memory climbs from about 40 MB to **2.5 GB within 5 s of the view opening and 7-10 GB** during the load, falling to 2.5 GB when it ends. That is likely Graphite scratch textures for blurred draws (about 1.4 GB/s), and it explains the multi-second stalls. The other long tasks (100-330 ms, 194 in 120 s) are React renders run by its scheduler (`MessagePort::Accept`): `IntentList` (`IntentList.jsx:184`, 11% of renderer JS, with `Dots`, `RowCost`, `Tooltip` per row), `Pipeline`, `TokenView`. GC is small (MinorGC 0.8 s, MajorGC 0.1 s). The canvas JS is only 8% (`drawSphere` 3%; `onMutation` at `PulseView.jsx:262` 2.5%, one forced layout per DOM mutation batch).

**2. Main process.** Busy 40-54% of wall time (was 80-94%), tasks up to 280 ms. **58% of its JS is chokidar directory reads** (`readdirp._read` → `filterPath` → chokidar's own `_isIgnored`/`entryPath`, i.e. `path.relative/resolve` per entry), from the project watch at `watcher.js:231`. The app's `ignored` callback is only 6%. The cost refresh is down to 4% (`loadCrossMachineCost`), `readJsonSafe` 3.5%, GC 3.5%. Main busy leads the renderer's long React tasks by about 1 s (correlation 0.42 at a 1 s lag): watcher → debounced IPC (about 20 mojo messages/s) → full list re-render. It does not line up with the GPU stalls (correlation -0.15).

**3. Listeners and heap: churn, not a leak.** `UpdateCounters` shows a sawtooth: listeners 570 → up to 13,311 and heap 34 → 196 MB, both back to about 570-800 and 35-60 MB after each major GC. DOM nodes go 3.8k → 9k → 3.8k. The source is DOM recreated by unmemoized re-renders (dev mode doubles it); the earlier "growth" was a trace that ended before a GC.

**4. Ranked fixes.**
1. Bake glow into sprites or drop it for bolts: per root segment × 2 layers a `shadowBlur` stroke (`scene.js:1739-1750`), plus `hotRun` (`:1658`), forks (`:1714`), `:1773`, asteroids (`:2188`, `:2197`). Try one wide low-alpha stroke under the core instead of a blur. Small to medium; confirm with the `SharedContextState` counter.
2. Ring shadow every frame: the flat path blurs the whole ring texture each frame (`scene.js:1446`, `shadowBlur 18`, offset 12). Bake the shadow into the ring canvas once (`ring.js:11` or `drawRing`). Small.
3. A/B test without Graphite: `app.commandLine.appendSwitch('disable-features', 'SkiaGraphite')` in `src/main/index.js` before ready, one trace. One line, and a quick way to show whether the GPU memory blow-up is Graphite on this Intel Mac.
4. Project watch: replace chokidar for the whole-repo watch with one recursive `fs.watch` (FSEvents on macOS), as the `ponytail:` note at `watcher.js:199` foresees. Medium (about one day).
5. `React.memo` on the `IntentList` row (`IntentList.jsx:272`) and `RowCost` (`:55`), so a cost refresh re-renders only changed rows. Small.
6. `onMutation` (`PulseView.jsx:262`): observe only the stage's ancestors' children, not `document.documentElement` subtree. Small.

## After GPU fixes (2026-12-08 06:43 trace)

**Coverage.** `.traces/astrometrics-20261208-065706.json` has full data from 06:43:13 to about 06:45:45 (0-152 s); the canvas drew its first frame at 30 s and stopped drawing at about 150 s (view left or window hidden), so 60-150 s of the agent window (62-177 s) is measured. After 175 s the app is idle in the trace. Dev build, JS samples on.

| Measure (agent window) | Before (01:52 trace) | Now (06:43 trace) |
|---|---|---|
| Canvas frames/s | 1-7 (19 in the first 10 s) | 14-23, about 17 (29 when idle) |
| Frame gaps > 1 s / > 200 ms | 2 (4.65 s, 6.90 s) / many | 0 / 15, worst 251 ms |
| Longest `FinalizeFrame` | 4-7 s (GPU backpressure) | 130 ms |
| Renderer tasks > 100 ms | 194 in 120 s, up to 330 ms | 5 in 90 s, up to 181 ms |
| GPU main busy | about 100% | still 94-100% |
| GPU: canvas `Flush` / `Deserializing` / `SwapBuffers` | 52 s / 26 s / 29 s (of 115 s) | 7 s / **69 s** / 9.7 s (of 90 s) |
| `SharedContextState` memory | 2.5 GB at open, 7-10 GB under load | 300 MB peak, flat |
| Renderer JS heap / listeners peak | 196 MB / 13,311 | 157 MB / 5,195 (back to 33-40 MB / 570) |
| Main busy / tasks > 100 ms | 40-54%, up to 280 ms | 38%, 25 in 120 s, up to 195 ms |
| Chokidar share of main JS | 58% | 61% |

**1. Frames.** The multi-second stalls are gone. The 15 gaps over 200 ms (all 200-251 ms) are the renderer waiting (75% idle inside them) while the GPU main thread is still full. The one 5.4 s gap (30-36 s) is not a stall: rAF ran at 58/s with no canvas draws, GPU 13% busy. GC is small (89 MinorGC, 344 ms; 2 MajorGC, 43 ms). Renderer JS: canvas 51% (`drawLinks` 14.5%, of which `strokeBolt` 11%; `drawSphere` 14.4%; `drawFileNames` 7.7%), React 33% (`IntentList` now 1.7%, was 11%; `onMutation` gone), but `sameValue` (`memoByValue.js:10`) costs 5.1% and React DEV logging about 7%.

**2. GPU.** The memory blow-up is gone: `SharedContextState` 50 MB to 300 MB at view open and flat, Skia 257 MB peak, SharedImage 300 MB. The GPU is still about 100% busy, but now on CPU work in the GPU process, not fill: 77% is `DoRasterCHROMIUM::Deserializing` (replaying the canvas's draw ops, about 31 ms per frame), and frames now come 3-4 times as often. So the op count per frame is the cost: about 34 radial-gradient blobs per bolt plus three strokes per segment (`strokeBolt`, `scene.js:1711`; `glowStroke` `:1672`). The blurs left are minor: `:640` only for a struck mark (or without sprites), `:1169` only for a name outside its sphere, `:1458` only when the ring cache is rebuilt.

**3. RSS to 2 GB.** No tracked pool explains it: GPU tracked memory 300 MB at most, renderer JS heap 157 MB at most (back to 38 MB), main JS heap 50 MB to 75-90 MB live (peaks 160 MB). The rest is untracked in the trace (GPU driver/IOSurface memory, allocator pages not returned after GC). The sampler sums every process, so it cannot say which; split its RSS per process type to find out.

**4. Main.** 25 tasks over 100 ms (max 195 ms), still chokidar: `readdirp._read` 61% of main JS (`_formatEntry`/`lstat` 35%, `filterPath`/`_isIgnored`/`path.relative` 25%), from the project watch at `watcher.js:231`. The app's own `ignored` callback is 6%, `loadCrossMachineCost` 4.6%.

**5. Ranked next fixes.**
1. Bolt glow as stamped sprites: draw each glow blob from one cached radial sprite with `drawImage` instead of a new `createRadialGradient` fill per blob, and cap blobs per bolt (`strokeBolt`, `scene.js:1711`). Targets the 69 s of `Deserializing`. Small to medium.
2. Project watch on one recursive `fs.watch` (FSEvents) instead of chokidar (`watcher.js:231`, ponytail at `:199`). Removes 61% of main JS and the 100-200 ms tasks. Medium (about a day).
3. Per-process RSS in `.traces/sample-load.sh` (separate GPU, renderer and main columns) to place the 2 GB. Tiny.
4. `sameValue` (`memoByValue.js:10`): JSON-stringifies every prop on every render; compare a cheap version key (`updatedAt`/length) first. Small, about 5% of renderer JS.
5. Cache `fileLabel` (`scene.js:756`) by path and band: it calls `measureText` per name per frame. Tiny, about 3%.
6. Measure the next trace on a production build: React DEV logging (`logComponentRender`, `jsxDEV`) inflates renderer JS by about 10%.

## After draw-call fixes (2026-12-08 07:25 trace)

**Coverage.** `.traces/astrometrics-20261208-072929.json`, 0 s = about 07:25:13. The canvas drew from 75 s (07:26:28) to 195 s; the agent load ran 75-172 s, the app idled after. Data runs to 235 s (07:29:08); tracing stopped at 256 s. The 200 MB buffer (`DISCARD`) is exactly full with 7,360 chunks dropped, so it filled at about 235 s, not at 07:28:10. Dev build, JS samples on; the uncommitted `scene.js`/`memoByValue.js` edits were live (`glowBlob`, `differsCheaply` appear in the samples).

| Measure (agent window) | 06:43 trace | 07:25 trace |
|---|---|---|
| Canvas frames/s | 14-23, about 17 (29 idle) | 13-20, about 16 (29 after the load) |
| Frame gaps > 1 s / > 200 ms | 0 / 15, worst 251 ms | 1 (1.17 s, the view opening) / 16 more, worst 276 ms |
| Longest `FinalizeFrame` | 130 ms | 13 ms |
| Renderer tasks > 100 ms | 5 in 90 s, up to 181 ms | 3 in 97 s, up to 124 ms |
| GPU main busy | 94-100% | 93-100% |
| GPU `Deserializing` / `Flush` / `SwapBuffers` | 69 s / 7 s / 9.7 s (of 90 s) | 73.9 s / 9.3 s / 10.2 s (of 97 s) |
| `Deserializing` per raster call / per canvas frame | about 31 ms / about 45 ms | 30.5 ms (p50 27, p90 72, max 200) / 45 ms |
| `SharedContextState` peak | 300 MB, flat | 289 MB, flat; back to 28-50 MB after the view closed |
| Renderer JS heap / listeners peak | 157 MB / 5,195 | 145 MB / 5,307 |
| Main busy / tasks > 100 ms | 38%, 25, up to 195 ms | 40-55%, 25, up to 200 ms |
| Chokidar share of main JS / `sameValue` share of renderer JS | 61% / 5.1% | 63% / 6.2% |

**1. Frames.** No change from 06:43. The 16 gaps over 200 ms are the renderer idle (74%) waiting on the GPU; 85% of the gap time is GPU `Deserializing`, single calls up to 200 ms. `FinalizeFrame` itself never blocks now (13 ms max).

**2. GPU: the stamping did not cut the cost.** `Deserializing` (replaying the canvas ops in the GPU process) is still 76% of GPU main, about 45 ms per frame. It tracks the bolts: per 2 s bin it correlates 0.5 with `strokeBolt`/`glowStroke` JS per frame, and with no bolts on screen it is 4-5 ms per frame (40-70 ms under load). The stamped blobs are now at most 12 per bolt, so the bulk is elsewhere in the bolt: the root is drawn segment by segment, each segment as two layers of `glowStroke` = 4 stroke ops, about 12 root segments = about 48 strokes per bolt (`scene.js:1799`), and every bolt is drawn under an `evenodd` clip made of a huge rect plus one arc per sphere (`scene.js:2100-2107`), so each of its ~90 ops is clipped by a complex path. The GPU process has no native stacks in the trace, so the split between op count and clip cost is inferred, not measured.

**3. GPU memory.** Tracked GPU memory does not explain the 634 MB RSS after the load: `SharedContextState` falls to 28-50 MB, Skia stays 85 MB, `SharedImageStub` 173 MB (81 MB at start), about 290 MB tracked at the end against 530 MB at 190 s. The rest is memory freed by Chromium but not returned to macOS (Metal/IOSurface pools, allocator pages), which RSS still counts.

**4. Main RSS drop at 07:28:10.** Not the buffer: the trace records for another minute. It matches the end of the agent load: main slices fall from about 8,000 to about 600 per 5 s at 07:28:13, and a memory-reducing major GC (`V8.GCFinalizeMCReduceMemory`, 168.7 s) plus two more major GCs ran from 07:28:02 to 07:28:08.

**5. Ranked next fixes.**
1. Root as one path per layer (`scene.js:1799`): draw the root in 2-3 width steps instead of per segment, about 48 → 12 strokes per bolt. Small. Then check the frame cost in one trace.
2. Bolt clip (`scene.js:2100-2107`): add only the discs whose box meets the bolt's box, and skip `clip` when none does. Small; a one-trace A/B with the clip off shows how much it costs.
3. Project watch on one recursive `fs.watch` (`watcher.js:231`, ponytail at `:199`): 63% of main JS and the 25 tasks over 100 ms. Medium (about a day).
4. `sameValue` (`memoByValue.js:10`): the fast path only proves "different", but memoised props are mostly equal, so both JSON strings are still built. Keep each value's JSON in a `WeakMap`, or reuse the previous object at the IPC receiver when its JSON is unchanged so the reference check answers. Small, about 6% of renderer JS.
5. Halo strokes: merge the two halos in `glowStroke` (`scene.js:1704`) into one, a third fewer strokes everywhere; needs the visible check named in code-summary. Small.
6. Next trace on a production build (React DEV is about 15% of renderer JS: `jsxDEV`, `logComponentRender`, `runWithFiberInDEV`).

## After bolt root and clip fixes (2026-12-08 07:42 trace)

`.traces/astrometrics-20261208-074630.json`, 0 s = 07:42:04 (app start). Agent window measured: 56-171 s (07:43:00-07:44:55). Dev build, JS samples on.

| Measure (agent window) | 06:43 | 07:25 | 07:42 |
|---|---|---|---|
| Canvas frames/s | about 17 | about 16 | 19 (11-28 per 5 s; 29 idle) |
| Gaps > 200 ms / worst / > 1 s | 15 / 251 ms / 0 | 16 / 276 ms / 1 | 11 / 310 ms / 0 |
| GPU main busy | 94-100% | 93-100% | 95% |
| `Deserializing` per canvas frame | about 45 ms | 45 ms | 39.5 ms (86 s of 115 s; 9 ms after the load) |
| Longest `FinalizeFrame` | 130 ms | 13 ms | 29 ms |
| Renderer busy / tasks > 100 ms | - / 5 | - / 3 | 23% / 2, up to 126 ms |

Biggest remaining draw cost in renderer JS: `drawSphere` (`scene.js:1056`), 16% of non-idle samples, mostly `nameSprite` (`:1250`) and `sphereNet` (`:931`, called per frame at `:1106`); bolts (`strokeBolt`) are down to 7%. The GPU is still the limit: `Deserializing` is 75% of GPU main.

The person's verdict: "better still, some slow lightning still but a world of difference from when we started".

**Left for US-0429:** the GPU replay of canvas ops (39.5 ms per frame under load) still caps frames at about 19/s; next cut sphere ops (cache the sphere net per sphere instead of rebuilding it each frame), then the chokidar project watch on main.
