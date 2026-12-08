# Code Generation Plan: US-0308 Bridge replay

## Summary

- Builds: a Replay tab in the intent detail, with a scrubber, markers, playback and skip idle, stage cards, a cut waterfall, readouts, a question ghost and live follow
- Touches: new `src/renderer/replay.js` and `src/renderer/Replay.jsx`; `Waterfall.jsx` (gap threshold parameter), `IntentDetail.jsx` (tab), `sv.json`/`en.json`, CSS
- Tests: about 14 unit tests (`tests/renderer/replay.test.js`) and 8 component tests (`tests/renderer/Replay.test.jsx`), plus one tab test in the existing IntentDetail tests

## Design

- `replay.js` is pure (no React):
  - `clipSpans(spans, t)` keeps the spans started by `t` and ends them at `t`. A span still running at `t` is `open`.
  - `markersOf(spans)` returns stage starts, gates, questions and parks, sorted by time.
  - `stepMarker(markers, t, dir)` returns the next or previous marker.
  - `advance(t, dtMs, speed, gaps, end)` moves the playhead and jumps over idle gaps. It returns `{ t, skippedMs }`.
  - `questionAt(events, spans, t)` returns the question that is waiting at `t`, with its text, options and reply.
  - `currentStage(spans, t)` returns the stage in progress at `t`.
- `Waterfall.jsx`: `findGaps(rows, threshold = PAUSE_THRESHOLD)` gets an optional threshold. Skip idle calls it with 2 minutes.
- `Replay.jsx`:
  - Props: `events`, `spans`, `pipeline`, `live`.
  - Scrubber: a native `<input type="range">`, with marker ticks drawn over it.
  - Speed pills and a Play/Pause pill. Playback is driven by `requestAnimationFrame`.
  - Stage cards from `stateAt(spans, t)`.
  - `<Waterfall spans={clipSpans(...)} finished />`.
  - Readouts in Blocks.
  - The ghost is an `<aside>`.
  - Under reduced motion the CSS turns transitions off.

## Steps (TDD: Red, then Green, then Refactor for each layer)

- [x] Step 1: Project structure. No new dependency. The new files sit beside `Waterfall.jsx`.
- [x] Step 2: Runner check. `npx vitest run --project renderer tests/renderer/replay.test.js tests/renderer/Replay.test.jsx` runs. (US-0308 NFR2)
- [x] Step 3: Business logic Red. Write failing tests in `tests/renderer/replay.test.js` for:
  - `clipSpans` (FR1.2)
  - `markersOf` and `stepMarker` (FR4)
  - `advance` with skip idle (FR2, FR3)
  - `questionAt` (FR5)
  - `currentStage` (FR1.3)
  - `findGaps` with a threshold (FR3)
- [x] Step 4: Business logic Green. Implement `replay.js` and the `findGaps` threshold.
- [x] Step 5: Business logic Refactor, with the suite green.
- [x] Step 6: Frontend Red. Write failing tests in `tests/renderer/Replay.test.jsx`:
  - Slider role, arrow keys, Home and End (FR7)
  - Stage cards equal `stateAt` at `t` (FR1.1)
  - The waterfall is cut at `t` (FR1.2)
  - Readouts (FR1.3)
  - Space and the Play pill play the replay, and the speed pills change the speed (FR2)
  - The "+N min" skip notice (FR3)
  - `]` and `[` move between markers (FR4)
  - The ghost shows the reply, or "no reply yet" (FR5)
  - Live follow and "Return to live" (FR6)
  - Add a Replay tab test to the IntentDetail tests (FR1)
- [x] Step 7: Frontend Green.
  - Write `Replay.jsx`.
  - Add the `replay` tab to `TABS` in `IntentDetail.jsx`.
  - Add the i18n keys `intents.tabs.replay` and `intents.replay.*` in `sv.json` and `en.json` (FR8).
  - Add the LCARS CSS, with `prefers-reduced-motion` (FR7).
- [x] Step 8: Frontend Refactor, with the suite green. Run ESLint and Prettier on the touched files.
- [x] Step 9: Environment and build. Nothing to change.
- [x] Step 10: Documentation and traceability.
  - Header comments name `US-0308 FRn`.
  - Write `code-summary.md` and `traceability.json`.
  - The NFR1 60 fps measurement is done in Build and Test.

## Story traceability

| Step | Requirements |
|---|---|
| 3–5 | FR1.2, FR1.3, FR2, FR3, FR4, FR5 |
| 6–8 | FR1, FR1.1–FR1.3, FR2–FR8 |
| 10 | NFR2; NFR1 recorded in Build and Test |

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
  "input_sha256": "sha256:62e0e9fa98cd86fbefaed196456b1ab91473689ff98919dd339561dd96d35b90",
  "contract_sha256": "sha256:b4ae8e1ec7217b124511fee47f9c29395d19f01a4e3b3abd23c00abd3e6afb59"
}
```

Layers that do not apply: data model, repository and API. The replay uses data the renderer already has, so there is no new IPC.
