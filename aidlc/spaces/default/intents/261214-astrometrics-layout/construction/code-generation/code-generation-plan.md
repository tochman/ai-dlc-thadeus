# Code Generation Plan: US-0095 Astrometrics keeps one layout whether the project is live or idle

## Summary

- Builds: an Astrometrics arm whose height does not depend on live activity, so only the window height picks the layout
- Touches: `src/renderer/PulseView.jsx`, `src/renderer/theme.css`, `tests/renderer/PulseView.test.jsx`
- Tests: 3 renderer tests (jsdom) in the existing PulseView test file

Zero-Unit fix on the quick-fix plan, story US-0095 in `docs/features/epic-00-fixes.md`. Test posture: TDD (team), Minimal strategy plus a targeted regression; the existing suite stays green.

Cause (developer scan, 2026-12-14): `PulseView.jsx` `fit()` (about lines 220-233) sets `short` when the room below the frame is less than `286 + armTall + 70 + padTall`, and `armTall` is the arm's measured height. Since US-0424 FR3.1 the arm draws the "Last 15 minutes" activity block (about line 485, `r && hasTouches`) only when there are touches. A live project therefore gets a taller arm and the `pulse-view--short` row layout (`theme.css` about 2276-2281). `fit()` is also not rerun when that block appears or disappears.

## Steps

- [x] **Step 1 — Runner ready.** Verify the `renderer` vitest project and run the unit-scoped command in `unit-test-instructions.md` once. Record it there.

- [x] **Step 2 — Frontend behaviour, Red** (AC1, AC2, AC4). In `tests/renderer/PulseView.test.jsx` add:
  - at one window size, a snapshot with touches (live) and one without (idle) give the same `pulse-view--short` state (AC1);
  - the activity block's slot is in the arm in both states, so the arm's height cannot depend on touches (AC1);
  - switching an open view from idle to live does not toggle `pulse-view--short` (AC2).
  Run and record the failing output.

- [x] **Step 3 — Frontend behaviour, Green** (AC1, AC2). In `PulseView.jsx`, always render the activity block in the arm; when there are no touches, give it a class that keeps its space but hides it (`visibility: hidden`, `aria-hidden`), added in `theme.css`. `fit()` then measures the same arm whether live or idle. Run the test file until green.

- [x] **Step 4 — Frontend behaviour, Refactor.** Name the hidden state clearly; add a `US-0095` comment at the block and at `fit()` saying why the slot is always there. Tests stay green.

- [x] **Step 5 — Short-window layout still works** (AC3). Confirm the existing US-0063 FR10 tests still pass; if none covers a short window, add one: a short window gives `pulse-view--short`.

- [x] **Step 6 — Full verification** (AC4). Once: `npx vitest run tests/ --coverage`, `npx eslint . --max-warnings 0`, `npx prettier --check .`. A failure is fixed, never waived.

- [x] **Step 7 — Documentation and traceability.** `code-summary.md` and `traceability.json` for the stage. No user-facing text or i18n key changes.

## Coverage and risk

- Coverage floor 80% lines over `src/**` (team rule), checked by Build and Test on the full suite.
- US-0423 FR2 ("an idle ring has no activity block") now holds visually only: the block is invisible, not absent. Its existing tests may need to check that the block is hidden rather than missing.
- An idle project in a borderline window now gets the row layout that only live projects got before. That is the point: both get the same layout.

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
