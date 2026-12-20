# Code Generation Plan: US-9902 (Astrometrics crash and idle layout)

Story: US-9902 in `docs/features/epic-00-fixes.md`. Branch `fix/US-9902` from main after v0.4.9.

Two reports from the person, 2026-12-20, full screen, v0.4.9 code:
- **Active (a Claude session working):** Astrometrics shows "The view could not be loaded." with TRY AGAIN. The view crashes. Top priority.
- **Idle, no file activity:** the ring collapses to needle lines; the "ring is quiet" card covers the upper elbow; the tile column starts halfway down the arm and Tools hangs below the bottom bar; Last 15 minutes is missing; the lower elbow is gone; the frame stops well above the bottom of the screen. Reference: `aidlc/spaces/default/intents/261219-v049-fixes/construction/build-and-test/reference/astrometrics-idle-broken-2026-12-20.png`.

The target for every state is `aidlc/spaces/default/intents/261219-v049-fixes/construction/build-and-test/reference/astrometrics-person-2026-12-19.png`: one layout, tiles stacked in the left arm, ring in the stage, Activity Focus top right.

## Steps

- [x] **Step 1: Reproduce both, before any change.** Run the app from this branch with this project's real data, full screen and in the window. Open Astrometrics while an agent session is active and while idle. Capture the exact error behind "The view could not be loaded" (renderer console / error boundary, the stack trace) and the input that triggers it. Screenshot the idle state. Say what each screen shows.
- [x] **Step 2: Failing tests first.** (a) A renderer test that feeds Astrometrics the input that crashes it and fails on today's code. (b) A test that the empty state (no files) builds a whole ring at the same radius as with files, with all five tiles present. (c) The screenshot test gains idle/empty in the window and full screen, checking the tile column sits inside the frame between the elbows, both elbows whole, the frame reaches the bottom of the window, and the quiet note sits inside the stage clear of the elbow. All must fail on today's code.
- [x] **Step 3: Restore v0.4.5.** The person chose (2026-12-20): put back `src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js` and the Astrometrics rules in `src/renderer/theme.css` exactly as in tag `v0.4.5`, then check the crash and the idle layout are gone in the real app. Name which later change caused the crash.
- [x] **Step 4: Re-add only what must stay**, one at a time, each checked in the real app idle and active: free sessions in the ring (US-0098), the aligned LCARS frame and BACK height (US-0100, shared frame in every view), whole folder labels without emojis. Anything else from v0.4.6–v0.4.9 in those files is left out and listed in the report.
- [x] **Step 5: Look.** Render every state in the real app (active, idle, empty; window, full screen, terminal open) and go through each shot element by element against the reference image. Then update the screenshot baselines, run the full suite with coverage, ESLint and Prettier.

## Out of scope

Busiest, labels and spheres keep US-0100's behaviour.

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
