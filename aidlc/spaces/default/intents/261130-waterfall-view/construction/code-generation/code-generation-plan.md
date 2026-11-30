## Summary

- Builds: Waterfall tab in intent detail — stages, units and agents on one time axis with waiting time and cost
- Touches: src/renderer/Waterfall.jsx (new), IntentDetail.jsx (tab), en.json/sv.json (i18n keys), Waterfall.test.jsx
- Tests: ~8 renderer tests covering bar rendering, gate-wait hatching, cost track, empty state, reduced motion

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

## Plan Steps

1. [x] Add `waterfall` to the TABS array in `src/renderer/IntentDetail.jsx` after `units`, before `cost` (FR1)
2. [x] Create `src/renderer/Waterfall.jsx` component reading `detail.spans` and `cost` props (FR1.1, FR1.2)
3. [x] Implement time axis with @visx/scale and @visx/axis (FR1.1)
4. [x] Render one bar per span (phase, stage, unit, agent) (FR1.1)
5. [x] Add gate-wait hatched coral segment inside stage bars (FR2)
6. [x] Add "Waiting for approval N min" panel text (FR2.1)
7. [x] Add header readout: total duration + waiting share (excluding parked) (FR3)
8. [x] Add cost track underneath bars, cumulative over time (FR4)
9. [x] Hide cost track when no token readings exist (FR4.1)
10. [x] Implement pause folding for gaps > 30 min with toggle (FR5, FR5.1)
11. [x] Add event click handler → switch to Timeline tab with expanded row (FR6)
12. [x] Implement live growth for running bars via project:changed (FR7, FR7.1, FR7.2)
13. [x] Render backward jump as two attempt rows + jump marker (FR8)
14. [x] Add i18n keys to en.json and sv.json (FR9)
15. [x] Apply LCARS styling, keyboard nav, screen reader labels (FR10, FR10.1)
16. [x] Handle reduced motion: instant width, no breathing (NFR2)
17. [x] Handle empty state: "No timeline data yet" (NFR3)
18. [x] Write renderer tests in tests/renderer/Waterfall.test.jsx (NFR4)

## Story-to-Code Traceability

| Plan Step | Requirements | Story |
|-----------|-------------|-------|
| 1 | FR1 | US-0305 AC: new Waterfall tab |
| 2-4 | FR1.1, FR1.2 | US-0305 AC: one bar per span on one time axis |
| 5-6 | FR2, FR2.1 | US-0305 AC: 12 min hatched coral segment |
| 7 | FR3 | US-0305 AC: header readout = timeShare |
| 8-9 | FR4, FR4.1 | US-0305 AC: cost track ends at Cost tab total |
| 10 | FR5, FR5.1 | US-0305 AC: pause folded with toggle |
| 11 | FR6 | US-0305 AC: click event → Timeline expanded |
| 12-13 | FR7, FR7.1, FR7.2, FR8 | US-0305 AC: live growth, backward jump |
| 14 | FR9 | US-0305 AC: t() in sv and en |
| 15-17 | FR10, FR10.1, NFR2, NFR3 | US-0305 AC: keyboard, screen reader, LCARS |
| 18 | NFR4 | Project 80% coverage floor |