# Test Results — 261219-v049-fixes

Branch `fix/v049-fixes`, with `origin/main` merged in first (main had only `.thadeus` syncs).

## Run 3 (2026-12-19, after the LCARS frame changes)

The person asked for frame alignment after run 2 was approved; Code Generation was reopened (U3 Changes 2 and 3, Step 28: header row heights, one strip, shared frame hairline and 20 px elbow leg in every view, whole-name labels, Busiest fixed, arm floor 60%).

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 0 | 267 files; 4522 passed, 1 skipped; lines 95.83% (18796/19612) |
| `npx eslint .` | 0 | clean |
| `npx prettier --check .` | 0 | clean |
| `npm run test:visual` (fresh build) | 0 | 4 passed |

`npm run perf:check` was not rerun: the change is CSS layout and label placement only, and the person accepted the perf breaches as noise in run 2.

## Run 2 (2026-12-19, after loop-back 1)

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 0 | 267 files; 4516 passed, 1 skipped; lines 95.83% (18790/19607), statements 93.97%, branches 87.37%, functions 91.83% |
| `npx eslint .` | 0 | clean |
| `npx prettier --check .` | 0 | clean |
| `npm run test:visual` (fresh build; Electron, a real Chromium engine) | 0 | 4 passed: Astrometrics one layout live (window, full screen, terminal open, 1440×900, 1280×720), idle; Free flight list and detail |
| `npm run perf:check` (branch, run A) | 1 | OVER startupMs 3480/330, viewSwitchMs 22/19, viewSwitchP95Ms 201.9/88, freeFlightShowMs 91.61/64, freeFlightReloadMs 75.57/61 |
| `npm run perf:check` (branch, run B) | 1 | OVER startupMs 364/330, pulseFrameP95Ms 22.7/21.3, freeFlightMainHeapMb 13.24/12; the rest ok |
| `npm run perf:check` (unchanged `origin/main`, for comparison) | 1 | OVER freeFlightMainHeapMb 12.08/12; startupMs 302, pulseFrameP95Ms 21.2, the rest ok |

**Perf decision (the person, 2026-12-19):** accepted as noise. Unchanged `main` also breaches (`freeFlightMainHeapMb`), and the breached figures differ between the two branch runs; no figure breached in both. Not proven: that the branch adds nothing to `freeFlightMainHeapMb` (13.24 against 12.08 on main) or `pulseFrameP95Ms` (22.7 against 21.2). Recheck these two if the release `.dmg` feels slower.

A first full-suite run in this round failed one test, `pulseSprites.test.jsx` (release and rebuild of cached labels). Cause: U3's loop-back added the `NAME_LAYOUT` memo and `releaseSprites()` did not reset it. Fixed in this stage in `src/renderer/pulse/scene.js` (one line, the failing test first); all 261 `tests/renderer/pulse*` tests pass.

Real-app screens after loop-back 1: `tests/.tmp/real/shots/` (gitignored), checked against the person's reference image.

## Run 1 (2026-12-19)

The full suite had 3 failures: feature docs still said 📋 Planned (fixed: 🚧 In progress for v0.4.9); `dialogScriptReply` case 6 at 212 ms under load (passes alone, 18/18); `noNativeTitle` on `PulseView.jsx` (fixed in loop-back 1). The person's screenshot showed Astrometrics missing FR3.1–FR3.4 in their layout, and the screenshot test missed it (FR4.1). This led to loop-back 1.

## Loop-Back Log

### Loop-back 1 — 2026-12-19T18:45:00+01:00

- **Diagnosis:** U3 fitted and checked the ring only in the tiles-on-top layout. In the person's layout (tiles in the left arm), the ring is cut off, labels overlap and are cut, Busiest wraps, and the legend boxes are empty. The screenshot size rule (80% of the smaller side) passes a small ring. `PulseView.jsx` uses a native `title=`.
- **Root-cause stage:** code-generation, unit u3-astrometrics.
- **Planned fix:** take the person's screenshot (`reference/astrometrics-person-2026-12-19.png`) as the target. The ring fills the stage and is never cut off. Labels never overlap. Busiest stays on one line and the legend is filled. The app's tooltip replaces `title=`. The screenshot tests cover the arm layout. Look at the rendered screens.
- **Estimated impact:** effort about one U3 build; cost tokens only; risk medium (visual). The person chose "Retry with fix", then decided: one layout always (tiles in the left arm); in short rooms Tools goes into two columns and the arm shrinks to no less than 75%.
