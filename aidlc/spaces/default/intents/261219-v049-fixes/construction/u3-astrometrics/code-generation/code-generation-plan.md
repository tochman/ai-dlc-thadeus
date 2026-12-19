# Code Generation Plan: U3 u3-astrometrics (US-0100)

## Summary

- Builds: Astrometrics ring that fills its view and is never cut off, readable labels, Busiest as name and tool on one line, filled legend boxes, free-session touches in `pulse:list`, and Astrometrics screenshots in the local visual suite
- Touches: `src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js`, `src/main/pulse.js`, `tests/renderer/PulseView.test.jsx`, `tests/renderer/pulseScene.test.jsx`, `tests/main/pulse.test.js`, new `tests/visual/astrometrics.visual.spec.js` with its baselines
- Tests: about 7 new or changed unit tests (TDD) and 2 screenshot tests (full screen and window) with committed baselines

Brownfield, TDD (Testing Contract: team, minimal strategy). Design: `inception/domain-design/components.md` (PulseFeed, AstrometricsView), ADR-005. Uses U1's free-session index v4 (touched paths per session) and U2's `playwright.visual.config.mjs` and `npm run test:visual`. LCARS look; text through `t()` in sv and en; no emojis in the ring; no new dependency.

## Steps

- [x] Step 1: Runner check. Run the unit command from `unit-test-instructions.md` on the unchanged tree; it must pass before the first Red. (all)
- [x] Step 2: Free touches, Red. In `tests/main/pulse.test.js`: under "All project activity", `pulse:list` returns the touched files of free sessions from the free-session index (rebuilt sessions included) next to live hook touches; the index read is cached. (FR3.5)
- [x] Step 3: Free touches, Green. In `src/main/pulse.js`, read the touched files from the U1 index (reuse its read function, no journal reads) and merge them into the feed. Refactor while green.
- [x] Step 4: Ring fit, Red. In `pulseScene.test.jsx` / `PulseView.test.jsx`: the scene's radius follows the stage's measured free size (width and height after the frame and terminal), so the ring fills the view and its bounds stay inside the stage at full-screen and window sizes. (FR3.1)
- [x] Step 5: Ring fit, Green. Size the stage from its container (`ResizeObserver` on the stage element) in `PulseView.jsx` and compute the radius from the smaller free side in `pulse/scene.js`. Refactor while green.
- [x] Step 6: Labels, tile, legend, Red. In `PulseView.test.jsx` / `pulseScene.test.jsx`: ring labels have no emojis or raw markdown and a font size readable at 100% zoom (at least the app's base label size); the Busiest tile shows the agent name and its tool on one line with no id fragment; each READ / WRITE / DELETE legend box is filled with its chart colour. (FR3.2, FR3.3, FR3.4)
- [x] Step 7: Labels, tile, legend, Green. Strip emojis and markdown before placing labels and set the label size in `pulse/scene.js`; rework the Busiest tile and legend markup in `PulseView.jsx`; any new text keys in sv and en. Refactor while green.
- [x] Step 8: Astrometrics screenshots, Red. In `tests/visual/astrometrics.visual.spec.js` (U2's config and fixture approach, with live stand-in agents): Astrometrics in full screen and in the window; the test also asserts the ring's bounding box lies inside the stage and is at least a set share of its smaller side, so a cut-off or shrunken ring fails. First run without baselines fails. (FR4.1)
- [x] Step 9: Baselines. Run `npm run test:visual -- --update-snapshots`, look at each PNG, then run `npm run test:visual` green. (FR4.1)
- [x] Step 10: Run the full unit command, ESLint and Prettier on the touched files, and `tests/main/i18nKeys.test.js`; all green.
- [x] Step 11: Code summary, traceability and source manifest (Step 5 files).

### Loop-back 1 (Build and Test, 2026-12-19): fix against the person's screenshot

Target: `construction/build-and-test/reference/astrometrics-person-2026-12-19.png` (tiles in the left arm, the layout the person runs). See `construction/build-and-test/test-results.md` § Loop-Back Log.

- [x] Step 12: Find out first. Open the person's layout (tiles in the left arm) in the built app and in the screenshot fixture; record which layouts exist (left arm, tiles on top, short) and what decides between them, and take a screenshot of each before any change.
- [x] Step 13: Screenshot test, Red. Add the left-arm layout to `tests/visual/astrometrics.visual.spec.js` (window and full screen). Assert in every layout: the ring's drawn box lies inside the stage (never cut off by the frame, bottom bar or terminal); its diameter is at least 90% of the stage's smaller free side; going from window to full screen the ring grows when the smaller free side grows; ring labels' boxes do not overlap each other. Must fail on today's code. (FR3.1, FR3.2, FR4.1)
- [x] Step 14: Ring fit, Green. Size the ring from the stage the ring really gets in every layout (left arm, tiles on top, short), so it fills it and is never cut off. (FR3.1)
- [x] Step 15: Labels, Red then Green. A unit test with many files in one directory (as in the screenshot: many `tests/.lea…`) shows overlapping labels; lay labels out so none overlap (thin out or group crowded ones, e.g. one label for a group) and long paths show their readable end (file name) instead of a cut prefix. (FR3.2)
- [x] Step 16: Busiest and legend in every layout, Red then Green. Tests in the left-arm layout: Busiest on one line (shorten, full text in the app's tooltip), legend boxes filled with the chart colours. (FR3.3, FR3.4)
- [x] Step 17: Native tooltip. Replace `title=` at `PulseView.jsx` (Busiest) with the app's tooltip component; `tests/renderer/noNativeTitle.test.jsx` passes.
- [x] Step 18: Perf check selectors. `scripts/perf.mjs` still waits for `free-flight-session` and clicks `free-flight-open`, which U2 removed; use the selectors `tests/e2e/freeFlight.spec.js` uses now (`intent-list-row` inside `free-flight-view`).
- [x] Step 19: Baselines and looking. Rewrite the Astrometrics baselines with `--update-snapshots=all`, LOOK at every PNG next to the person's screenshot, and report what each shows; then `npm run test:visual` green.
- [x] Step 20: Unit command, `noNativeTitle`, `i18nKeys`, ESLint and Prettier on touched files; all green. Update the Step 5 files.

### Change 2 (after Build and Test, 2026-12-19): LCARS frame alignment

The person: "not all elements of the lcars frame are well aligned and the back button needs the same height as the rest of the frame."

- [x] Step 21: Measure first, in the real app (`tests/.tmp/real/`): the bounding box of every Astrometrics frame element (the elbows, the header bar pieces, the title, the subtitle box, LIVE, BACK and its end cap, the tile column, the strip under the tiles, the bottom bar and its cap). Compare them with the same elements in a view whose frame is right (the intents view). List every edge or height that is off.
- [x] Step 22: Red. In `astrometrics.visual.spec.js`, check that every header-row element has the same top and height as the header bar (BACK included), and that the tile column, the strip and the elbows meet flush, in every state already covered. It must fail on today's code.
- [x] Step 23: Fix the alignment (prefer the shared LCARS frame's own sizes over new numbers), rewrite the baselines with `--update-snapshots=all`, look at the real-app shots in every state, then the unit command, ESLint and Prettier. Update the Step 5 files.

### Change 3 (2026-12-19): the person's choices after Change 2

- [x] Step 24: Short rooms, Red then Green. Let the arm scale below 75% until the column fits above the lower elbow (1280×720 and terminal open); no light bar shows through a tile gap. Replace the 75% floor test.
- [x] Step 25: Shared frame, Red then Green. In the shared LCARS frame, the inner hairline runs down to the lower elbow (no stray end dot) and the lower elbow's leg is as tall as the bottom bar (20 px). Every view uses it: screenshot the intents view, Free flight and Astrometrics and look at each.
- [x] Step 26: Labels, Red then Green. Ring labels show whole folder names only (parent added only when two names clash); a label that doesn't fit whole is left out, its files stay on the ring. No middle shortening.
- [x] Step 27: Spheres unchanged (person's choice). Rewrite baselines with `--update-snapshots=all`, look at every real-app shot element by element, then the unit command, ESLint and Prettier. Update the Step 5 files.
- [x] Step 28: Red then Green, from the coordinator's look at the Change 3 shots and the person's 60% choice: LIVE/IDLE box shown at every width; one strip under the tiles; Tools names whole with a space after each tag; Busiest whole wherever it fits; arm scale floor 60%.

## Story traceability

| Requirement | Steps |
|---|---|
| FR3.1 | 4, 5, 8 |
| FR3.2 | 6, 7 |
| FR3.3 | 6, 7 |
| FR3.4 | 6, 7 |
| FR3.5 | 2, 3 |
| FR4.1 (Astrometrics) | 8, 9 |

Test configuration: existing `vitest.config.mjs` (`main` and `renderer` projects) and U2's `playwright.visual.config.mjs`, unchanged.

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
