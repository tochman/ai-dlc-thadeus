# Code Summary: US-0428 Astrometrics profiling

## Part A: tools

- `src/main/profileTrace.js` (new), wired in `src/main/index.js`: `THADEUS_TRACE=1` records a Chromium trace (GPU, renderer, main) from app ready to quit into `.traces/` (git-ignored). Off by default; failures are logged, never thrown.
- `scripts/perf-lib.mjs` `screenAndGpuCpu`, `scripts/perf.mjs`: the perf run reports GPU-process CPU next to screen CPU (FR4.1).

## Part B: fixes (figures in `cost-ranking.md`)

- **Sprites (ranks 1 and 2, on).** `src/renderer/pulse/scene.js`: `drawFrame` option `sprites`. A resting mark's glowing dot (`glowDot`) and a sphere's 3D name (`nameSprite`, `paintName`) are painted once, glow included, and stamped each frame, so the screen canvas has no blurred draw and no per-glyph draw list for them. A name changing every frame (drag, zoom) is drawn directly until it has held for 200 ms. Turned on in `src/renderer/PulseView.jsx`.
- **Bounded caches (the person's memory rule).** All are bounded, keyed only by what the picture depends on, and freed by `releaseSprites()`. The view calls it when the canvas size changes and when Astrometrics closes.
  - Glow sprites: an LRU of 128, each about 68 x 68 device px at scale 2 (18 KB), so 2.3 MB at most.
  - Name sprites: one per sphere, replaced in place, at most 16 (about 90 KB each), so about 1.5 MB.
  - Effects layer (option 3): one canvas of CSS size, about 5.7 MB at 1500 x 950, made only when `lowFx` is on.
  - The tilted ring cache (US-0427) stays one picture per ring.
  - Nothing is kept per frame or per touch.
- **FR5 idle loop (on).** `PulseView.jsx`: the loop stops after `IDLE_MS` (10 s, `scene.js`) with no new snapshot or pointer movement, even while an agent is active. A new snapshot, any pointer movement or the window being shown starts it again.
- **Option 3, effects at device scale 1 (built, off).** `drawFrame` option `lowFx` draws the bolts, build-ups, asteroids and flashes into one layer and stamps it under and over the spheres. It is off in the view because in the hidden window each stamp waited on a GPU flush (p95 17.6 to 85 ms).
- **Option 4, stacked canvases: not built.** The reason is in `cost-ranking.md`.
- `scripts/perf.mjs`: new `--only astrometrics-quiet` scenario (FR4, FR5).

## Main-process fixes (2026-12-07 agent-load test)

1. **Audit parse cache.** `loadAuditEvents` (`src/main/projectService.js`) keeps each shard's parsed events by root, intent and file, keyed on mtime and size. A shard that grew is parsed only from the start of its last `---` line (`splitFinished`, `parseAuditFrom`, `mergeParsed` in `parsers/audit.js`); a shrink or same-size change re-parses in full. Entries go when the shard disappears or the last window on the root closes (`clearAuditCache`). A failed cached read logs and parses in full. Checked once against a full parse: 148 growth steps over 37 real shards, identical.
2. **Cost loop.** `writeSnapshot` (`usageSnapshot.js`) already skipped unchanged content; it now records its own write (pending, then mtime and size), and the usage watcher (`watcher.js`) skips that event (`isOwnSnapshotWrite`). `project:cost` (`ipc.js`) runs through `coalesced(computeCost, 3000)`: one run at a time per project and space, plus one shared trailing run no sooner than 3 s after the last start. The first call after a quiet period runs at once.
3. **Renderer listeners.** Every `addEventListener`, observer, interval and bridge subscription in `src/renderer` is removed by its effect's cleanup; no leaking file:line was found by reading. A renderer heap snapshot under agent load is the next check.
4. **Pulse ignore check.** One long-running `git check-ignore --stdin -z --non-matching -v` per project (`createIgnoreChecker`, `watcher.js`), answers cached per path, restarted at most every 10 s, closed with the watcher; a dead process falls back to one `git check-ignore` per file. The chokidar `ignored` test walks the path once against a prefix set and always skips `.git`, `node_modules`, and top-level `out`, `dist`, `.traces`.

## Tests

- `tests/renderer/pulseSprites.test.jsx` (new, 8 tests) covers:
  - no blurred draws on the screen canvas
  - cache hit on the next frame
  - no rebuild during a drag
  - the same glyphs in the sprite
  - the glow cache bound
  - release
  - the effects layer at CSS size, stamped additively, reused and freed
- `tests/renderer/PulseView.test.jsx`:
  - New: FR5 stop and restart; sprite release on resize and close.
  - Changed: three tilt tests now read the tilt from `data-yaw`/`data-pitch`, because the tilted glyphs moved into the name sprites.

## Known limits

- The hidden-window perf run does not show GPU fill, so NFR2's 30% is not shown for any fix. A visible-window trace (`THADEUS_TRACE=1 npm run dev`) is the check.
- During a sphere's fade, its name's glow is 2 px instead of 2 x alpha px.
- A mark's glow can be up to 1/8 wider or narrower than before, from the depth scale rounding.

## GPU and re-render fixes (2026-12-08, after the trace)

From the 2026-12-08 trace (GPU about 100% busy, GPU memory 40 MB to 7-10 GB, 4-7 s `FinalizeFrame` stalls). Approved by the person; no new tests (tests paused).

- **Bolts without blur** (`scene.js` `glowStroke`, `hotRun`, `strokeBolt`, `drawAsteroids`): each blurred stroke is now two wider, faint, round-joined strokes in the bolt's colour under the core, added as light. The tip dot and the asteroid tail and rock get faint wider discs. No `shadowBlur` is left in the bolt or asteroid paths.
- **Ring shadow baked** (`scene.js` `drawRing`): the flat ring, shadow included, is now cached like the tilted one, keyed on view, size, zoom, device scale and colours. `RING_CACHE` is a `Map` capped at 2 (the ring and the one fading out) and is emptied by `releaseSprites()`.
- **Re-renders** (`memoByValue.js`, new): `IntentList`'s row (`IntentRow`, extracted) and `RowCost`, `Pipeline` and `TokenView` are memoised by prop value, because each refresh brings new objects over IPC. `selection.choose` and `IntentDetail`'s `showFile` and side `onOpen` are stable callbacks.
- **`onMutation`** (`PulseView.jsx`): it now watches only the stage's ancestors, each for its own children, not the whole document subtree.
- **Hidden-window perf** (`npm run perf -- --only astrometrics-heavy`, scale 2, median of 3): 9.6 ms median, p95 16.9 ms, 12.7 frames/s, GPU CPU 7.78%, 5.16 CPU ms/frame. That is within noise of before, as expected: the hidden window does not show GPU fill. A visible-window trace (`SharedContextState` memory, `FinalizeFrame`) is the real check.
- **Not done:** the Graphite switch (not asked for). The struck mark's glow (`scene.js` about :640) and the sphere network glow (about :1169) still blur every frame; they were outside this change.
- **Tests to update:** 10 tests in `tests/renderer/pulseScene.test.jsx` still check the old drawing: blurred bolt strokes, stroke counts, and the flat ring drawn straight onto the screen canvas. They fail until they are rewritten.

## Draw-call and list fixes (2026-12-08, after the 06:43 trace)

From the 06:43 trace (GPU process 77% replaying canvas ops). Approved by the person; no new tests (tests paused).

- **Bolt glow stamped** (`scene.js` `glowBlob`, `strokeBolt`): each glow blob is a `drawImage` of a cached radial sprite, keyed by colour and a power-of-two size bucket (8 to 64 device px), in the existing `GLOWS` LRU (cap 128). At most 12 channel blobs per bolt (`BLOBS_PER_BOLT`), spread evenly and widened by the root of the spacing gained; the blooms stay.
- **Labels cached** (`scene.js` `fileLabel`): the cut name is kept by path, folder flag, rounded band and font in `LABELS`, an LRU capped at 512, emptied by `releaseSprites()`.
- **`sameValue` fast path** (`memoByValue.js` `differsCheaply`): different type, array length, key count or version key (`updatedAt`, `version`, `mtime`) answers "different" without JSON; anything else still goes to the JSON compare.
- **Sampler** (`.traces/sample-load.sh`, git-ignored): RSS per group (main, gpu, renderer, other) appended as four CSV columns.
- **Not done:** the three strokes per bolt path (two halos and a core) stay three; merging the halos changes the glow's falloff, which needs a visible check first.
- **Hidden-window perf** (median of 3): 10.7 ms median, p95 24.2 ms, 11.6 frames/s, GPU CPU 7.83%, 5.52 CPU ms/frame; within noise of before, as the hidden window does not show the GPU replay cost. A visible-window trace is the real check.
- **Tests to update:** `pulseScene.test.jsx` now has 12 failures (was 10): the two new ones count `drawImage` calls per frame, which now include the stamped blobs.

## Bolt root, clip and sameValue fixes (2026-12-08, after the 07:25 trace)

Fixes 1, 2 and 4 of the 07:25 ranking. Approved by the person; no new tests (tests paused).

- **Bolt root in width steps** (`scene.js` `strokeBolt`, `ROOT_STEPS = 3`): the root is 3 paths, each at the mean width of its stretch, instead of one path per segment: at most 12 root strokes per bolt (was about 48). Colours, halos and the taper from 2x at the rim stay; the taper is now in 3 steps.
- **Bolt clip only where needed** (`scene.js` `drawLinks`, `boltBox`, `discMeetsBox`): the `evenodd` clip holds only the other spheres that meet the bolt's box (channel, forks and sparks, padded by 8x glow + 20x (width + 1.5) + 10x zoom growth, covering the glow cloud, tip bloom and shockwave). With none, no `save`/`clip`/`restore`.
- **`sameValue` JSON cache** (`memoByValue.js` `jsonOf`): each object's JSON is built once and kept in a `WeakMap`. Assumes props are not mutated in place (marked `ponytail:`).
- **Hidden-window perf** (median of 3): 9.9 ms median, p95 24.2 ms, 11.5 frames/s, GPU CPU 7.68%, 6.04 CPU ms/frame; within noise, as the hidden window does not show the GPU replay cost. A visible-window trace is the real check.
- **Tests to update:** `pulseScene.test.jsx` now has 14 failures (was 12). The two new ones depend on the old drawing: the `whole()` helper rebuilds a bolt from 2-point root strokes, and one test expects every other sphere in each bolt's clip.
