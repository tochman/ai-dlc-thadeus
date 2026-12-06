# Test Results — US-0427

Run on `feat/US-0427`, 2026-12-06, by the main session (one full run before approval).

| Check | Command | Result |
|---|---|---|
| Unit and integration suite | `npx vitest run tests/ --coverage` | 249 files passed; 4,079 tests passed, 1 skipped |
| Line coverage (floor 80%) | v8, `src/**` | 95.58% lines (93.75% statements, 87.09% branches, 91.73% functions) |
| ESLint | `npx eslint .` | clean |
| Prettier | `npx prettier --check .` | clean |

`origin/main` had only `.thadeus` syncs and app doc updates since the branch point; no code to merge before this run.

## Performance (FR3.1)

`npm run perf`: hidden window, 1500×950 at device scale 2, median of 3 runs. Before: build of c9f352ec in a throwaway worktree; after: this branch.

| Figure | Before | After |
|---|---|---|
| Frame median (ms) | 5.8 | 6.8 |
| Frame p95 (ms) | 10.0 | 9.3 |
| Renderer CPU (%) | 1.50 | 1.39 |
| Startup (ms) | 592 | 537 |
| Peak memory (MB) | 440 | 452 |

Partly met: p95 and CPU are lower; the median frame and peak memory are higher, because the canvas now draws at device pixels (4× the pixels on retina, a fix made in this story). The scenario is light (about 5 frames/s), so it barely exercises the per-frame costs removed. See the heavier scenario below.

## Heavier scenario (FR3.1)

`node scripts/perf.mjs --only astrometrics-heavy --scale=<1|2>`: hidden window (1500×950 CSS px, `isVisible()` false in every run), 15 s measured. 8 active agents, about 5,000 touches (the TOUCH_LIMIT) on 400 files, 5 new touches every 250 ms, and pointer events in the page every 16 ms: a hover sweep, a zoom step in and out, a tilt drag on the ring. Before: c9f352ec in `.perf-before/` (only `src/main/index.js` patched for the hidden launch), removed afterwards; no app left running. Medians of 3 runs each.

Device scale 1 (the fair pair: both builds draw the same pixels). Runs interleaved, before and after in turn:

| Figure | Before | After |
|---|---|---|
| Frame median (ms) | 6.1 | 6.2 |
| Frame p95 (ms) | 12.7 | 13.5 |
| Frame max (ms) | 38.2 | 38.1 |
| Frames drawn per s | 16.2 | 15.9 |
| Renderer CPU (%) | 7.57 | 7.65 |
| CPU per frame (ms) | 4.54 | 4.82 |

A first scale-1 pair, run as blocks rather than in turn, gave before 6.5 / 12.0 / 17.8 ms and after 7.9 / 19.6 / 44.0 ms (median / p95 / max); its first after runs were the noisiest of all.

Device scale 2 (the real retina cost: the after build draws 4× the pixels, the before build draws CSS pixels):

| Figure | Before | After |
|---|---|---|
| Frame median (ms) | 8.0 | 6.5 |
| Frame p95 (ms) | 17.8 | 13.8 |
| Frame max (ms) | 39.7 | 25.1 |
| Frames drawn per s | 11.1 | 12.9 |
| Renderer CPU (%) | 5.72 | 6.91 |
| CPU per frame (ms) | 6.36 | 5.34 |

Result: no measurable per-frame gain. At the same pixels (scale 1) the two builds are equal within run-to-run noise. At scale 2 the after build draws 4× the pixels in the same or less time per frame, so the savings pay for the sharper retina canvas. Limit: a hidden window gets only about 9 to 23 animation frames a second, so the loop never reaches its 30 fps cap here; frame times are per frame and stay comparable, total CPU follows the frame rate.

## Known flake

`tests/main/pulseObserver.test.js` (timed file watch, not touched by this story) failed once in an earlier developer run and passed alone and in this run.

## Manual

The person checked the sphere names and network in the dev app and approved the look (text on the sphere surface, turning with the ring and network).
