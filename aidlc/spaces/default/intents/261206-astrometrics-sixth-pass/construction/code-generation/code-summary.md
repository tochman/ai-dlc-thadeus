# Code Summary — US-0427 Astrometrics, sixth pass

All 22 plan steps are built, TDD (red test first for each behaviour). Not committed.

## What changed

- **Names on the sphere (FR1.1–FR1.4)** `src/renderer/pulse/scene.js`: `sphereLabel(s, tilt, measure)` puts each glyph on the sphere's surface, in a band across the front, one or two lines just above and below the equator. The glyphs turn with the same rotation as the network (`tipper`, measured from the ring facing the camera) and are projected the same way, so they curve, foreshorten and roll with the tilt and fade toward the back. Facing the camera the name is centred and level. 80% size, at least 4 px, short display name (`sphereName`), 0.6 alpha with a soft glow. Approved by the person (message 7cef90bf). The old card and turn code is removed. Visual checks: `name-facing.png`, `name-yaw25-pitch25.png`, `name-yaw-25-pitch10.png`, `name-yaw0-pitch25.png` (harness in `render-names/`, hidden offscreen window).
- **Two-layer network (FR2.1–FR2.4)**: per-seed axes and phase (`netAxes`), free dots turning the other way, slow node wander within `NET_WANDER`. `tipper`'s pitch sign now matches the ring, so the net turns the same way as the ring and the names.
- **Speed (FR3.2–FR3.7)**: per-scene `lastByFile`/`lastByLink` lookups and `recentFrom`; `liveLinks` and `busy` once a frame, reused by `isSettled`; `fitSphere` cached per name and radius; a sphere is at most 13 strokes (net in 4 depth bands, rays in 3 steps, edge in 3 bands) with no body blur; the tilted ring is cached in an offscreen canvas per tilt, zoom, size, texture and device scale; the render loop is no longer restarted by hover, tilt, pan or zoom (`pointerRef`, `wakeRef`); `TOUCH_LIMIT` = 5000 in `src/main/pulse.js`.
- **Retina**: the Astrometrics canvas now holds device pixels (CSS size × `devicePixelRatio`) and draws in CSS pixels; the ring cache is built at the same scale.
- **Ring outside its area (found from the person's screenshot)**: the stage was fitted once and not again when a notice above pushed it down or the window got shorter, so the canvas ran under the terminal and past the window's bottom. This is older than this story (the `c9f352ec` build shows it too). The stage now refits on a window resize and when its top moves.
- **Perf runner** `scripts/perf.mjs`: Astrometrics scenario (fed 8 agents, 6 active, ~4,000 touches), at 1500×950 CSS px with deviceScaleFactor 2, in a hidden window (`THADEUS_PERF_HIDDEN=1` → `show: false`, `paintWhenInitiallyHidden`, no background throttling, no Dock icon; `src/main/index.js` `windowOptions`). Each run logs `BrowserWindow.isVisible()` (false in every run) and fails if a window shows. `PERF_SHOT=<png>` saves a screenshot, `PERF_RUNS=n` sets the run count.

## Perf, before and after (FR3.1)

Both hidden, 1500×950, devicePixelRatio 2, median of 3 runs, same machine (MacBookPro15,1). Before = a worktree of `c9f352ec` (only its window options patched to open hidden), removed afterwards.

| Figure | Before | After |
| --- | --- | --- |
| Astrometrics frame, median (ms) | 5.8 | 6.8 |
| Astrometrics frame, p95 (ms) | 10.0 | 9.3 |
| Astrometrics renderer CPU (%) | 1.50 | 1.39 |
| Frames drawn in 10 s | 58 | 50 |
| Startup (ms) | 592 | 537 |
| Idle CPU (%) | 1.35 | 1.30 |
| Peak memory (MB) | 440 | 452 |

**Read with care.** The after build draws four times the pixels (the canvas is now at device pixels; before it was at CSS pixels and scaled up, soft on retina). The scenario also loads the view lightly: about 5 frames a second and 1.4% CPU, so the costs this story removed (touch scans, per-frame ring stamps, loop restarts on pointer moves) barely show. p95 and CPU are lower; the median frame is 1 ms higher, which is the price of the sharp canvas. FR3.1's "after lower" holds for p95 and CPU, not for the median. Peak memory is 12 MB higher (the ring cache at device pixels, within run-to-run noise of ±15 MB seen across runs). Screenshots: `perf-before.png`, `perf-after.png`.

## Tests

New or changed: `tests/main/pulse.test.js` (touch cap), `tests/main/windowOptions.test.js` (hidden perf window), `tests/renderer/pulseScene.test.jsx` (lookups, frame state, fit cache, batched strokes, ring cache incl. device pixels, surface names, two-layer net), `tests/renderer/PulseView.test.jsx` (loop not restarted, wake on change, retina canvas, stage refit on resize and on a moved stage). Tests that described the old look were updated to the approved look (FR4.1).

Step 22: full suite `npx vitest run tests/ --coverage` 249 files, 4,079 passed, 1 skipped; lines 95.58%, statements 93.75%; `npx eslint .` clean; `npx prettier --check .` clean. In an earlier full run `tests/main/pulseObserver.test.js` (a timed file-watch test this story does not touch) failed once under load and passed alone and in the final run.

## Open

- The perf scenario is too light to show the per-frame savings; a heavier scenario (constant pointer moves, a tilted ring, 20+ active agents) would measure them.
- `render-names/` (visual check harness) stays in this folder as evidence; delete it if not wanted.
- No new user-facing text, so no locale changes (FR4.2).
