# Build and Test summary (US-0428, 2026-12-08)

**Build:** green. Electron dev build (`npm run dev`) and the full suite on `feat/US-0428`. Prerequisites: Node and `npm ci`; for traces, `THADEUS_TRACE=1 npm run dev`, then quit with Cmd+Q.

**Test types:** unit and component tests (vitest, `main` and `renderer` projects), the hidden-window perf scenarios (`npm run perf`), and four live traces of the visible app under a three-agent file load, read with Perfetto trace_processor. No new end-to-end tests.

**Coverage:** 95.63% lines over `src/**` (floor 80%). Results in `test-results.md`.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| FR1 | requirements.md | Dev-only trace switch: off by default, saved to a git-ignored folder, covers renderer, GPU and main, never touches a window | `THADEUS_TRACE=1` saves `.traces/astrometrics-<stamp>.json` on quit; categories include GPU and the V8 CPU profiler | `tests/main/profileTrace.test.js`; 5 traces recorded | code-generation | Met |
| FR2 | requirements.md | Costs ranked before fixing, each naming its code | Ranked per trace, with file:line | `cost-ranking.md` | code-generation | Met |
| FR3 | requirements.md | Fixes aimed at screen and GPU costs; main-process costs left for US-0429 | Screen and GPU fixes built. **Deviation:** at the person's request (2026-12-07), main-process fixes were also built here (audit cache, cost refresh limit, own-write skip, one git check-ignore) | `code-summary.md`; new tests | code-generation | Met, with deviation |
| FR4 | requirements.md | A perf scenario per fix; GPU CPU measured | `astrometrics-quiet` added and GPU CPU reported. Not every fix has its own scenario: the hidden window can't show GPU fill, so the visible-window traces were used instead | `scripts/perf.mjs`, `tests/main/perfLib.test.js`, `cost-ranking.md` | code-generation | Partly met |
| FR5 | requirements.md | Idle loop changed only if the person says so | The person said yes; the loop stops after 10 s idle and wakes on new activity | `tests/renderer/PulseView.test.jsx` | code-generation | Met |
| NFR1 | requirements.md | Heavy scenario at scale 2: p95 ≤ 33 ms | Hidden window: p95 24.2 ms. Visible window under agent load: about 19 frames/s, worst gap 310 ms | `npm run perf -- --only astrometrics-heavy`; 07:42 trace | code-generation | Met in the perf scenario; not met in the visible window under load |
| NFR2 | requirements.md | Each fix ≥ 30% lower median and p95 frame time and CPU | Not measured per fix. Whole-story change on the visible app: worst freeze 6.9 s → 0.31 s, frames/s 1–7 → 19, main CPU 124% → 60%, GPU memory 7–10 GB → 300 MB | `cost-ranking.md`, sampler runs | code-generation | Not met as written (gain shown for the whole story, not per fix) |
| NFR3 | requirements.md | Tests and perf never open the app visibly | Suite and perf run hidden; the visible traces were run by the person, as agreed | `scripts/perf.mjs` | code-generation | Met |
| NFR4 | requirements.md | Hit-testing, callouts, clicks, lightning and LCARS look still work; suite green, ≥ 80%, lint clean | 4,121 passed, 95.63%, ESLint and Prettier clean; the look checked by the person by eye | `test-results.md` | build-and-test | Met |
| CI | team.md | Full suite runs in CI on the pull request | Pull request not opened yet | — | build-and-test | Pending (runs on the pull request) |

## Readiness

- **Build-ready:** yes.
- **Test-ready:** yes; the suite is green locally.
- **Deployment-ready:** after the pull request's CI run.

## Known limitations and open items

- **Process deviation:** the code changes after the code gate (main-process, GPU, list and drawing-test fixes) were made in this stage at the person's direction, with tests paused and then written afterwards. No formal loop back to Code Generation was run.
- Some lightning still stutters under agent load. The GPU replays every bolt's drawing steps each frame, and sphere drawing (`scene.js:1056`) is the largest remaining screen cost. Moved to US-0429, together with replacing the chokidar project watcher.
- The bolt root now narrows in 3 steps instead of smoothly (`ROOT_STEPS`).
- The lighter glow layer (`lowFx`) is built but off, and stacked canvases were not built (see `cost-ranking.md`).
