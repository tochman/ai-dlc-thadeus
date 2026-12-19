# Test Results — 261219-v049-fixes (run 1, 2026-12-19)

Branch `fix/v049-fixes`, with `origin/main` merged in first (main had only `.thadeus` syncs).

## Commands

| Command | Exit | Result |
|---|---|---|
| `npx vitest run tests/ --coverage` | 1 | 267 files; 4504 passed, 3 failed, 1 skipped; no coverage report (Vitest skips it on failure) |
| `npx eslint .` | 0 | clean |
| `npx prettier --check .` | 0 | clean |
| `npm run test:visual` (Electron/Chromium, real browser engine) | 0 | 4 passed |
| `npm run perf:check` | running | result added when it ends |

Per-unit test commands are subsets of the full-suite run and were not run again.

## Failures

1. `tests/main/featureDocsStatus.test.js`: US-0098, US-0099 and US-0100 still said 📋 Planned after Code Generation. **Fixed in this stage:** marked 🚧 In progress for v0.4.9 in the epic file and `FEATURES.md`; the test passes (10/10).
2. `tests/main/dialogScriptReply.test.js` case 6: slowest reply 212 ms against 100 ms, under the full coverage run. The file passes alone (18/18) and this branch never touched it: machine load, not a defect.
3. `tests/renderer/noNativeTitle.test.jsx`: `PulseView.jsx:474 <span>` uses a native `title=` (the Busiest hover from U3). Not fixed: U3 code.

## Astrometrics against the person's screenshot (2026-12-19 18:39)

The person's app shows Astrometrics with the tiles in the left arm. Against the requirements:

- FR3.1: the ring is cut off at the bottom by the frame. In the U3 baselines (tiles on top) the ring uses about a third of the stage's width and hardly grows in full screen.
- FR3.2: labels overlap in a pile ("tests/.lea…" repeated) and long paths are cut ("docs/featu…", "dist-tmp/s…").
- FR3.3: Busiest wraps over two lines ("Other · / Unknown [UNK]").
- FR3.4: the READ / WRITE / DELETE legend boxes are empty outlines.
- FR4.1: the screenshot tests cover only the tiles-on-top layout, and their size check (80% of the smaller side) passes a small ring.

## Loop-Back Log

### Loop-back 1 — 2026-12-19T18:45:00+01:00

- **Diagnosis:** U3 fitted and checked the ring only in the tiles-on-top layout; in the person's layout (tiles in the left arm) the ring is cut off, labels overlap and are cut, Busiest wraps, legend boxes are empty. The screenshot size rule (80% of the smaller side) passes a small ring. `PulseView.jsx` uses a native `title=`.
- **Root-cause stage:** code-generation, unit u3-astrometrics.
- **Planned fix:** with the person's screenshot (`reference/astrometrics-person-2026-12-19.png` in this folder) as the target: the ring fills the stage and is never cut off in every layout; labels laid out without overlap and readable; Busiest on one line; legend filled in every layout; the app's tooltip instead of `title=`; screenshot tests add the left-arm layout and fail on a small or cut-off ring and on overlapping labels; the rendered screens are looked at before the unit is reported.
- **Estimated impact:** effort about one U3 build (~30 min); cost tokens only; risk medium (visual). Chosen by the person: Retry with fix.
