# Code Generation Plan: US-0430 perf costs left after US-0429, and Free flight profiled

## Summary

- Builds: five perf fixes at their cause (Astrometrics per-frame allocation, Bridge glow on the compositor, Cost view loads, chokidar watchers on recursive `fs.watch`, Free flight reload cache), each with a perf scenario and before/after figures
- Touches: `src/renderer/pulse/scene.js`, `src/renderer/theme.css`, `src/main/ipc.js`, `src/main/savings.js`, `src/main/opencodeDb.js`, `src/main/watcher.js`, `src/main/freeSessions.js`, `src/main/platforms/index.js`, `scripts/perf.mjs`, `docs/perf/`
- Tests: about 35 new unit tests across 7 test files, 1 hidden Playwright screenshot spec, 4 new perf scenarios

**Testing Contract:** TDD (team). For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green. Standard strategy, 5 to 8 tests per component. Only the test being worked on runs during the loop. Every perf run and screenshot uses a hidden window (`THADEUS_PERF_HIDDEN=1`). No budget is raised to make a run pass (NFR4).

## Steps

- [x] **Step 1. Runner and baseline (NFR1, NFR3).** Run the scoped command from `unit-test-instructions.md` and confirm it runs green. Then take the "before" figures from hidden runs on the production build: `--only astrometrics-heavy --profile` (GC and `drawImage` shares, frame median/p95), Bridge idle shown, view switch (Cost, Intents), `FSEventWrap` handle count, and a Free flight profile (CPU and heap, list and detail, 200 sessions). Write them to a new "US-0430" section of `docs/perf/profile-2026-12.md`.

**FR1 Astrometrics** (`tests/renderer/pulseScene.test.jsx`). Cause, to be confirmed by Step 1's profile: `drawFrame` (scene.js:2432) and `drawSphere` (1058) allocate on every frame. They build new arrays and maps (`withAngles`, `placed`, a sorted copy, sphere nets), 4 radial gradients per sphere, rays from the RNG, and `rgba()`/`towardWhite` strings (split/map/join). `drawLinks` builds 2 Maps.
- [x] **Step 2. Red:** a sphere's gradients, rays and net are built once per size, colour and layout, and are reused across frames; `towardWhite` returns a cached string. **Green:** cache per sphere, keyed on radius, colour and layout version. **Refactor.**
- [x] **Step 3. Red:** `drawFrame` on a settled layout makes no new arrays or maps for `placed`, sort or geo (counted with a spy). **Green:** reuse scratch arrays and the layout's sorted order until it changes. **Refactor.**
- [x] **Step 4. Red:** `drawImage` calls per frame for resting marks drop: one stamped layer for resting glow dots and names, redrawn only when they change. **Green:** extend the existing `stampLayer` cache to resting marks and names. **Refactor.** Frame budget still holds (FR1.3).

**FR2 Bridge** (`tests/main/theme.test.js`, `tests/e2e/bridgeLook.spec.js`).
- [x] **Step 5. Red:** a theme test fails while any endless animation (`lcars-glow-steel`, `token-wave-flow`) animates `filter`, `box-shadow` or `stroke-dashoffset`. **Green:** draw the glow once as a static `::after` layer and animate only its `opacity`. Move `token-wave-flow` to a `transform: translateX` on a repeated pattern. Keep `data-hidden` pausing and reduced motion. **Refactor.**
- [x] **Step 6.** A hidden Playwright spec takes retina screenshots of Bridge with lit token segments, the live rate line and a running DAG node, before (on `main`) and after. They are saved in `tests/.tmp/bridge-look/` and copied to `construction/code-generation/design/` for the person to approve (FR2.2).

**FR3 View switch** (`tests/main/savings.test.js`, `tests/main/opencodeDb.test.js`, `tests/main/ipc.test.js`). Cause, to be confirmed: `project:savings` re-reads every intent's transcripts with no cache (savings.js:252). `readOpencodeMessages` also opens a synchronous `DatabaseSync` on the main thread on every call (opencodeDb.js:27). No process is spawned on the Intents path, so Step 1 names its 40 ms cause.
- [x] **Step 7. Red:** `loadSavings` reads an unchanged transcript once; a changed size or mtime reads it again. **Green:** a per-file cache keyed on path, size and mtime. **Refactor.**
- [x] **Step 8. Red:** `readOpencodeMessages` keeps one open handle per database and re-queries only when the file's mtime changes. **Green:** a memoised handle and result. **Refactor.**
- [x] **Step 9.** Fix the Intents cause Step 1 found, with a Red test before it, or record "within budget" with its figure.

**FR4 Watchers** (`tests/main/watcher.test.js`).
- [x] **Step 10. Red:** on macOS, `watchFiles`, `intentsDir` (watcher.js:378), worktree plans (307), `watchFilesIn` (324), `watchForAidlc` (448), `agentChannel.js:125` and `thadeusSync.js:220` use the recursive `fs.watch` path with their own ignore and depth filters, and still report add, change and unlink. **Green:** pull the recursive branch of `watchProjectFiles` (watcher.js:207-240) out into `watchRecursive(base, { filter, depth })` and route those callers through it. Linux keeps chokidar. **Refactor.**

**FR5 Free flight** (`tests/main/freeSessions.test.js`, `tests/main/platforms.test.js`, `tests/renderer/FreeFlightView.test.jsx`).
- [x] **Step 11. Red:** `listMergedPulls` called twice within 60 s calls the platform once (fake timers); after 60 s it fetches again; a failure keeps the last good list and is logged. **Green:** a per-root cache with a 60 s lifetime in `platforms/index.js`. **Refactor.**
- [x] **Step 12. Red:** `listFreeSessions` runs `git log` only for sessions whose first/last commit or journal summary changed since the last reload. **Green:** a per-session commits cache, keyed on session id and range. **Refactor.**
- [x] **Step 13.** Fix the other top costs the Step 1 Free flight profile shows, each with a Red test first (FR5.3).

**Scenarios, budgets and docs**
- [x] **Step 14. (NFR1, FR5.4)** Add `--only` scenarios `bridge-shown`, `view-switch`, `watcher-handles` and `free-flight` to `scripts/perf.mjs` (SCENARIOS plus a branch each), with tests in `tests/main/perfLib.test.js`. Add Free flight figures to `budgets.json`/`budgets.md` (measured figure plus 20%).
- [x] **Step 15.** Take the "after" figures with the same runs as Step 1 and write the before/after table to `docs/perf/profile-2026-12.md`.
- [x] **Step 16.** Run the scoped tests, ESLint, Prettier and `npm run perf:check`, all green.

**FR3.2 revision** (asked for at the Code Generation review: Cost 26.6 ms and Intents 28.4 ms median, target 21 ms). The JavaScript is already fast; what is left is the browser working out styles, laying out and painting the view.
- [x] **Step 17.** Profile both switches with `--only view-switch --profile` and name what makes each page heavy: number of rows and DOM nodes, costly CSS (filters, shadows, large gradients, `:has`, deep selectors), forced layouts. Write it to `docs/perf/profile-2026-12.md`.
- [x] **Step 18. Red:** a test fails while the view draws every row. **Green:** cut at the cause found in Step 17, with the smallest change that holds. In order of preference: `content-visibility: auto` with `contain-intrinsic-size` on rows and sections off screen; drawing only the visible rows (with the code already here, no new dependency); keeping the view mounted between switches instead of rebuilding it. **Refactor.** The LCARS look stays the same. If anything visible changes, take hidden retina screenshots before and after into `design/view-switch/` for the person to approve.
- [x] **Step 19.** Take the after figures (3 hidden runs, medians), then run the full suite with coverage, ESLint, Prettier and `npm run perf:check`. Set FR3.2 in `traceability.json` back to `OK` only if both medians are under 21 ms; otherwise leave `GAP` with the figures.

## Traceability

FR1.1 Step 1; FR1.2 Steps 2–4, 15; FR1.3 Step 16 · FR2.1 Step 5; FR2.2 Step 6; FR2.3 Steps 1, 15 · FR3.1 Step 1; FR3.2 Steps 7–9, 17–19 · FR4.1 Step 1; FR4.2 Step 10 · FR5.1 Step 1; FR5.2 Steps 11–12; FR5.3 Step 13; FR5.4 Step 14 · NFR1 Steps 14, 16; NFR2 every Red step; NFR3 Steps 1, 6, 15; NFR4 Step 14.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "ultra-express",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: tdd\n- **Methodology evidence**: Decided at the practices interview (test first for new work), carried over from the baseline. Git history cannot show test-first ordering, so this is not re-proven from evidence.\n- **Ordering**: For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.\n- **Runner**: vitest 5.1.0 with three projects: `main` (node, `tests/main/**`, 98 files), `scripts` (the timed hook-script tests, run after the others, retried twice), and `renderer` (jsdom, `tests/renderer/**`, 53 files, Swedish locale).\n- **End-to-end**: Playwright 1.65 drives the built app through Electron (`tests/e2e`, US-0608). This is new since the baseline.\n- **Test count**: about 1,630 `it`/`test` lines by a static grep (1,136 in `main`, 497 in `renderer`). The baseline's 353 was out of date. Not counted by running the suite.\n- **Coverage floor**: 80% line coverage, v8, over `src/**` and the app's opencode plugin. Some agent and dialog files each hold 80% on their own. Set up in `vitest.config.mjs` and checked in CI. Current percentage not measured here.\n- **Suite green before merge**: the full suite (`npx vitest run tests/ --coverage`) runs in CI on every pull request into `main` and on every version tag.\n- **Manual check**: the built macOS `.dmg` is still checked by hand before a release tag. The built-app Playwright tests in CI do not replace this check."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "tdd",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - Red: write the failing tests and record the failing command output.",
      "Data model / database behavior - Green: implement only enough behavior to pass.",
      "Data model / database behavior - Refactor: improve the implementation while tests stay green.",
      "Repository / data access - Red: write the failing tests and record the failing command output.",
      "Repository / data access - Green: implement only enough behavior to pass.",
      "Repository / data access - Refactor: improve the implementation while tests stay green.",
      "Business logic - Red: write the failing tests and record the failing command output.",
      "Business logic - Green: implement only enough behavior to pass.",
      "Business logic - Refactor: improve the implementation while tests stay green.",
      "API / endpoint - Red: write the failing tests and record the failing command output.",
      "API / endpoint - Green: implement only enough behavior to pass.",
      "API / endpoint - Refactor: improve the implementation while tests stay green.",
      "Frontend behavior - Red: write the failing tests and record the failing command output.",
      "Frontend behavior - Green: implement only enough behavior to pass.",
      "Frontend behavior - Refactor: improve the implementation while tests stay green.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:d8347a1726267a8894545f9b48ef3b22f5d772b2a0e13fcc736e8c0259713e5d",
  "contract_sha256": "sha256:9e2cfcb01d34805ed1dda6749d90ccfe6f13cb5522926b4a2cbed198e73594ac"
}
```
