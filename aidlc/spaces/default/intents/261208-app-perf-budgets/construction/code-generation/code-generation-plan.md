# Code Generation Plan: US-0429, the whole app stays fast and light

## Summary

- Builds: app-wide profiling and view-switch timing in `npm run perf`, written budgets with a check that fails a pull request, the macOS project watcher on `fs.watch`, cached lightning bolts, and a fix for each further top cost the profile finds
- Touches: `scripts/perf.mjs`, `scripts/perf-lib.mjs`, `src/main/watcher.js`, `src/renderer/pulse/scene.js`, `.github/workflows/release.yml`, `package.json`, `docs/perf/`
- Tests: about 25 new unit tests (perf-lib budgets and profile summaries, watcher on macOS, bolt cache), plus one perf scenario per fix

Requirements: `inception/requirements-analysis/requirements.md`. Methodology: TDD (Red, Green, Refactor per behaviour). Every run is hidden (`THADEUS_PERF_HIDDEN=1`, perf throws if a window shows) (NFR1).

## Steps

### A. Ready and measure

- [x] Step 1: Check the runner: `npx vitest run tests/main/perfLib.test.js` passes as it stands. (NFR2)
- [x] Step 2: Red: `tests/main/perfLib.test.js` gains failing tests for `summariseCpuProfile` (top functions by self time from a CDP profile), `summariseHeap` (largest retained constructors from a heap snapshot summary) and `viewSwitchStats` (median and p95 of click-to-painted times). Record the failing output. (FR1.1, FR1.2)
- [x] Step 3: Green: add those helpers to `scripts/perf-lib.mjs`. In `scripts/perf.mjs` add: `--project <path>` to profile against a real project (this repository) instead of the fixture; `--profile` to write main and renderer CPU profiles and heap snapshots to `.traces/` through the Chrome DevTools protocol; view-switch timing (click to next painted frame) in the views pass; Bridge, Features and Configuration in the views pass beside the existing arms; `--soak <seconds>` for the hour run. (FR1.1–FR1.3)
- [x] Step 4: Run the profiles on the production build against this repository, idle and per view, plus one hidden hour (`--soak 3600`). Write the top costs, before any fix, to `docs/perf/profile-2026-12.md`. (FR1.1–FR1.3)

### B. Budget check

- [x] Step 5: Red: failing tests for `checkBudgets(results, budgets)`: passes within budget; fails on idle CPU, memory, memory growth, startup, view switch, frame median and frame p95 each; `--steady` checks only memory, growth and CPU; growth over a short run is scaled to the hour budget; and a regression sets a non-zero exit code (today perf prints REGRESSION but exits 0). (FR3.1, FR4.1–FR4.3)
- [x] Step 6: Green: implement `checkBudgets` in `scripts/perf-lib.mjs`; `scripts/perf.mjs --check [--steady]` reads `docs/perf/budgets.json` and sets `process.exitCode = 1` on any breach. Refactor: route the old baseline compare through it.

### C. Fixes at the cause

- [x] Step 7: Red: `tests/main/watcher.test.js` gains failing tests for `watchProjectFiles` on macOS: uses one recursive `fs.watch`; maps changes to `write` and removals to `delete`; skips `.git`, `node_modules`, `out`, `dist`, `.traces` and git-ignored paths; `close()` stops it; a watcher error is logged and does not crash. Linux still uses chokidar. (FR2.2, NFR5)
- [x] Step 8: Green: in `src/main/watcher.js` use `fs.watch(root, { recursive: true })` on darwin, keeping the same skip rules and `{ ready, close }` shape; chokidar stays for Linux. Add perf scenario `--only watcher-churn` (many file writes in the project, main CPU measured), before and after figures. (FR2.2, FR2.5)
- [x] Step 9: Red: `tests/renderer/pulseScene.test.jsx` gains failing tests: a bolt's path is built once per restrike, not every frame; its drawn layer is cached and reused between restrikes; the cache is dropped when the bolt ends or the view resizes; the drawn result at a given time is unchanged. (FR2.3, NFR3)
- [x] Step 10: Green: in `src/renderer/pulse/scene.js` cache each bolt's geometry and render it once per restrike into an offscreen canvas, then draw that image each frame (one draw instead of the replayed glow, strokes and sparks). Also cache `sphereNet` per sphere (US-0428 cost-ranking). Measure with `--only astrometrics-heavy`, before and after. (FR2.3, FR2.4, FR2.5)
- [x] Step 11: For each further top cost in `docs/perf/profile-2026-12.md`: Red (a failing test plus a perf scenario that reproduces it), Green (the fix at its cause), before and after figures in the profile document. Each one is added to this plan as its own step before it is built. (FR2.1, FR2.5)
  - [x] Step 11a: Main-process audit text retained. The idle heap snapshot of this repository holds 32 MB in 265 whole audit-shard texts, kept alive by the sliced strings of the parsed events (`src/main/parsers/audit.js` `parseBlocks`, cached by `loadAuditEvents` and `createAuditTurns`). Red: a test in `tests/main/auditCache.test.js` that parsed events of a large shard do not keep its text in the heap. Green: the parser copies the field strings out of the shard text. Before and after: main heap (strings) and main memory in the idle profile.
  - [x] Step 11b: Bridge idle animations (decided by the person: pause them while the window is hidden or minimised; the LCARS look is unchanged while it is visible). Red: a test in `tests/renderer/pauseWhenHidden.test.js` that one `visibilitychange` listener marks the root while `document.hidden` and clears it when shown again, and that `theme.css` pauses every animation (`animation-play-state: paused`) under that mark. Green: `src/renderer/pauseWhenHidden.js`, started from `main.jsx`, and the rule in `theme.css`. Before and after: Bridge idle CPU with the window hidden, from a new perf scenario `--only bridge-hidden`.
### D. Budgets and the pull-request check

- [x] Step 12: Write `docs/perf/budgets.json` and `docs/perf/budgets.md`: production figures after the fixes plus 20%, and the quick-check budgets for the development-mode build, derived the same way. `budgets.md` records the figures, the margin, and why timing runs locally (shared CI machines are noisy). (FR3.1–FR3.3, FR4.2, NFR4)
- [x] Step 13: `package.json` gains `"perf:check": "electron-vite build --mode development && node scripts/perf.mjs --check"`. The `verify` job in `.github/workflows/release.yml` gains "Perf check (memory and CPU)": `xvfb-run -a npm run perf:check -- --steady`, after the end-to-end tests. The timing check (`npm run perf:check`) is a required local step before a pull request, written in `budgets.md`. (FR4.1, FR4.2)
- [x] Step 14: Run `npm run perf:check -- --steady` twice on the same commit to check that both runs give the same result. (NFR4)
- [x] Step 15: Module header comments name US-0429 and the requirement; `docs/perf/baseline.md` is refreshed; traceability recorded. (NFR2)

## Traceability

FR1: steps 2–4 · FR2: steps 7–11 · FR3: steps 5, 6, 12 · FR4: steps 5, 6, 12–14 · NFR1: every perf run · NFR2: steps 1, 15 · NFR3: step 9 · NFR4: steps 12, 14 · NFR5: step 7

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
