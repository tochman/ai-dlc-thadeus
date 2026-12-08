# Code Generation Plan: US-0428 Astrometrics profiling

## Summary

- Builds: a dev-only live tracing switch, GPU-process CPU in `npm run perf`, then the drawing fixes the trace ranks first
- Touches: `src/main/profileTrace.js` (new), `src/main/index.js`, `scripts/perf-lib.mjs`, `scripts/perf.mjs`, `src/renderer/pulse/scene.js`, `src/renderer/PulseView.jsx`, `.gitignore`
- Tests: about 8 unit tests (main, perf-lib, renderer scene), plus one perf scenario per fix

Story: US-0428 (all steps). Methodology: TDD (team Testing Contract). Work is in two parts: Part A builds the tools, Part B fixes what the trace shows. Part B cannot be planned file by file before the person records a trace; its steps are fixed in form, and the costs they target are written in `cost-ranking.md` first (FR2).

## Part A: tools

- [x] Step 1 (runner): confirm the scoped command in `unit-test-instructions.md` runs green on the current tree before any change.
- [x] Step 2 (FR1.1, FR1.2, FR1.4) Red: `tests/main/profileTrace.test.js`: off when the env var `THADEUS_TRACE` is unset (no `contentTracing` call at all); on when set, it starts recording at app ready with categories that include GPU and renderer, and on quit (or `stopTrace()`) writes the file to `<project>/.traces/astrometrics-<timestamp>.json`; it never touches a `BrowserWindow`; a failed `startRecording`/`stopRecording` is logged and does not throw. Run it, record the failure.
- [x] Step 3 (FR1) Green: `src/main/profileTrace.js` with `startTraceIfAsked(env, contentTracing, log)` and `stopTrace()`, injected deps so tests need no Electron. Wire it in `src/main/index.js` at `app.whenReady` and `before-quit`. Doc comments name `US-0428 FR1.x`.
- [x] Step 4 (FR1.2) Config: add `.traces/` to `.gitignore`.
- [x] Step 5 (FR1.3): categories cover `toplevel`, `gpu`, `cc`, `viz`, `blink`, `v8`, `disabled-by-default-devtools.timeline` so renderer, GPU and main show. Refactor while green.
- [x] Step 6 (FR4.1) Red: in `tests/main/perfLib.test.js`, a test for a pure helper that sums CPU per process type from `app.getAppMetrics()`-shaped samples and returns screen (`Tab`) and GPU (`GPU`) separately.
- [x] Step 7 (FR4.1) Green: add that helper to `scripts/perf-lib.mjs`; `scripts/perf.mjs` reports `gpuCpu` next to screen CPU in its output. Refactor while green.

## Human stop: record and rank (FR2, FR5)

- [x] Step 8: the person runs `THADEUS_TRACE=1 npm run dev`, uses Astrometrics until it is slow, and quits. The trace is read (Perfetto or `chrome://tracing`) and the top costs are written to `<record>/construction/code-generation/cost-ranking.md`, ranked by share of frame and CPU time, each naming its code line. Main-process costs go in a "For US-0429" list (FR3).
- [x] Step 9 (FR5): the person is asked whether the 30 fps loop should calm down when nothing new happens. Changed only on their yes, as its own Red/Green pair in Part B.
- [x] Step 10 (NFR2): `npm run perf` is run on the unchanged tree for the before figures (median, p95 frame time, screen and GPU CPU, heavy scenario, device scale 2), saved in `cost-ranking.md`.

## Part B: fixes, one per ranked screen/GPU cost (FR3, FR4)

For each cost, top first, until NFR1 holds:

- [x] Step 11..n Red: a scenario in `scripts/perf.mjs` (new or changed) that reproduces the cost, and a renderer unit test in `tests/renderer/` that pins the cheaper behaviour (for example a cache hit instead of a rebuild, no `shadowBlur` on a path that no longer needs it). Run only that test.
- [x] Green: the smallest change in `src/renderer/pulse/scene.js` or `src/renderer/PulseView.jsx` that passes it, LCARS look unchanged.
- [x] Measure: `npm run perf` after, figures beside the before in `cost-ranking.md`; each fix must show at least 30% lower median, p95, screen and GPU CPU (NFR2). A fix that does not is reverted and noted.
- [x] Refactor while green.

Added by the person on 2026-12-07 (approved in their own words):

- [x] Option 3 Red: a renderer test that, with `lowFx`, the bolts, build-ups, asteroids and flashes go into one effects layer at device scale 1, which is stamped onto the main canvas; text, lines and the ring stay on the main canvas at full device scale; the layer is reused frame to frame and freed by `releaseSprites()`.
- [x] Option 3 Green: the layer in `src/renderer/pulse/scene.js`, turned on in `src/renderer/PulseView.jsx`, bounded (one canvas, replaced on resize). Look unchanged apart from slightly softer glows.
- [x] Option 3 Measure: `npm run perf` after, figures beside the before in `cost-ranking.md`.
- [x] Option 4 (consider first): judge stacked canvases or CSS layers for the static ring and the effects against the one-canvas design; build only if it clearly cuts GPU fill or draw-list cost beyond options 1-3 and keeps hit-testing, callouts, file clicks and pointer events working; otherwise write the reason in `cost-ranking.md`.

## Wrap-up

- [x] Step n+1 (NFR1): heavy scenario at scale 2 shows p95 at or below 33 ms, recorded.
- [x] Step n+2 (NFR4): run the full suite once (`npx vitest run tests/ --coverage`), ESLint and Prettier; hit-testing, callouts, file clicks and lightning tests stay green.
- [x] Step n+3: `code-summary.md` and `traceability.json` written.

## Notes

- No new dependency (constraint). No visible window in tests or perf (NFR3): perf keeps its hidden window.
- The switch has no user-facing text, so no `t()` keys.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "express",
  "test_strategy": "minimal",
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
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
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
  "input_sha256": "sha256:69f379cebd5ca4b75e835b90fe767b456f268de999216aa4c513059b9b9c56ad",
  "contract_sha256": "sha256:9610e5b6c60ac5fe7395208364d0615da66d1754d147b83b89d68ad5d47e98e3"
}
```
