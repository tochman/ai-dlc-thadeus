# Code Generation Plan: US-9903 (Astrometrics ring size and quality)

## Summary

- Builds: a ring that never gets smaller than 75% of its full size, goes in under the terminal below that, and stays sharp at every zoom level
- Touches: `src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js`, maybe the Astrometrics rules in `src/renderer/theme.css`, and their tests
- Tests: about 5 unit tests, and new screenshots at the lowest, 100% and 200% zoom with the terminal closed and open

Story: US-9903 in `docs/features/epic-00-fixes.md`. Branch `fix/US-9903`.

## What the person decided (2026-12-26)

- **Full size** is the ring's size in this window with the terminal closed, at 100% zoom.
- **The floor is 75% of full size.** (Changed from 60% by the person, 2026-12-26.) The ring follows the free space down to it. Below it the ring keeps its size and its lower part goes in under the terminal. This replaces the US-9902 rule that the ring is never under the terminal.
- **One floor for space and zoom together.** The lowest zoom is the one that draws the ring at 75% of full size: 75% with the terminal closed, higher with it open, and 100% when the space has already brought the ring to the floor. It replaces the fixed 50%.
- One layout always: tiles in the left arm, ring in the stage, Activity Focus top right.

Today the stage may shrink to 160 px (`STAGE_MIN`) and `MIN_ZOOM` is 0.5, so the two multiply.

## Steps

- [x] **Step 1: Look before changing (AC4).** Confirm the runner (command in `unit-test-instructions.md`). In the built app, on unchanged code, take shots at 50, 100 and 200% zoom, terminal closed and open, live and idle. List each quality fault seen (blur, thin or broken lines, small text, overlapping names) with its cause in the code.
- [x] **Step 2: Size floor, tests first (AC1, AC2).** Red: the ring's radius follows the space down to 75% of full and never goes below it. Green: `fit()` measures both the closed and the present room and keeps the stage at least as tall as the 75% ring needs. The terminal already draws on top with a solid background, so the ring goes in under it. The arm, the elbows and the controls keep their one layout.
- [x] **Step 3: Zoom floor, tests first (AC3).** Red: the lowest zoom at full space is 75%, at the floor 100%, and a view already zoomed out is lifted when the terminal opens. Green: the clamp takes the lowest zoom from the ring's size. The zoom-out button is off at that limit. Wheel, keys and buttons share the one clamp.
- [x] **Step 4: Quality, tests first (AC4).** Fix the causes found in Step 1, each with a test where one can hold it. Text on the ring is never drawn under 10 px on screen; a name with no room is left out, not shrunk. Lines and sphere rims are at least 1 px. Cached pictures are built at the size they are shown, at the screen's pixel scale.
- [x] **Step 4b: Real folder names on the ring, tests first (AC6).** Added at the person's request, 2026-12-26: "I like text on the ring, preferably based on the current project's folder structure". The ring's small cells keep their look and always hold text, never bars in its place. Their made-up text (hex codes, milliseconds, ok/q/tx) becomes the open project's real folders: a cell in a folder's sector shows folders under it, and the ring shows the project's folders also when no file has been touched. This cell text is a texture at 100% and is read by zooming in, so the 10 px rule does not cover it; it must be sharp at every zoom.
- [x] **Step 5: Look again (AC1 to AC5).** Take the Step 1 shots again and go through each one element by element beside the reference `aidlc/spaces/default/intents/261219-v049-fixes/construction/build-and-test/reference/astrometrics-person-2026-12-19.png`. Update the screenshot test: its check that the stage ends above the open terminal now holds only while the ring is over the floor. Check that frame times are no worse than before.
- [x] **Step 6: Lint and notes.** ESLint and Prettier on the changed files; story references in the comments.

## Out of scope

The tiles' content, the spheres' behaviour, the highest zoom (400%) and any new setting.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "quick-fix",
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
  "input_sha256": "sha256:32f9485a07127186cb8a28b5e4ab3f6097bce5fdab89160d784fab8409d5b3ea",
  "contract_sha256": "sha256:f31d9aafeda74c38ba8466c86aae1bb4de2c82c3874b84513c12f063b38daa8c"
}
```

