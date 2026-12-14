# Code Generation Plan

## Summary

- Builds: A feature-first Spec Kit overview with contextual detail
- Touches: `src/renderer/SpeckitFeatures.jsx`, related Spec Kit view/style and locale files, renderer tests
- Tests: Requirement-focused renderer unit tests plus existing Spec Kit regressions

## Plan

1. [x] **Confirm the renderer test runner and scope the command.** Verify the existing Vitest renderer project and use the exact Spec Kit renderer test paths recorded in `unit-test-instructions.md`. (US-1412 FR1–FR5, NFR1–NFR3)
2. [x] **Frontend — FR1 Red.** Add a failing renderer test proving that multiple features, the active feature, and each feature's recorded flow progress are scannable from the overview. Record the failing command output. (US-1412 FR1)
3. [x] **Frontend — FR1 Green and Refactor.** Implement the feature-progress overview using the existing feature data and status semantics; keep unknown or unavailable state distinct from completion. Run the focused test green, then refactor with it green. (US-1412 FR1)
4. [x] **Frontend — FR2/FR3 Red.** Add failing renderer tests for a visible selected-feature phase/task summary, access to full task and artifact detail, and retention of feature context when detail is opened and closed. Record the failing command output. (US-1412 FR2, FR3)
5. [x] **Frontend — FR2/FR3 Green and Refactor.** Reshape selected-feature detail so its summary is prominent and the full task list and artifacts remain reachable in context. Run focused tests green, then refactor with them green. (US-1412 FR2, FR3)
6. [x] **Frontend — FR4/FR5 Red.** Add failing tests for discoverable commands and agent activity that remain distinct from recorded feature progress, and retain selection, active marking, live updates, archive/unarchive, and command actions. Reuse existing regression tests where they already verify these behaviors; record failing output for new tests. (US-1412 FR4, FR5)
7. [x] **Frontend — FR4/FR5 Green and Refactor.** Preserve and place the existing command, activity, selection, update, archive, and command-action surfaces in the revised hierarchy without implying unrecorded progress. Run the focused tests green, then refactor with them green. (US-1412 FR4, FR5)
8. [x] **Frontend — NFR1/NFR3 Red.** Add failing renderer assertions for readable progress at supported layouts and progress states that do not rely on color alone. Record the failing command output. (US-1412 NFR1, NFR3)
9. [x] **Frontend — NFR1/NFR3 Green and Refactor.** Apply responsive LCARS styling with non-color state cues; verify the focused tests and refactor while green. (US-1412 NFR1, NFR3)
10. [x] **Frontend — NFR2 Red.** Add failing checks that new user-facing strings resolve in Swedish and English and that interactive overview controls are keyboard-operable. Record the failing command output. (US-1412 NFR2)
11. [x] **Frontend — NFR2 Green and Refactor.** Add all new UI text through `t()` with both locale entries and ensure controls remain keyboard accessible. Run focused tests green, then refactor with them green. (US-1412 NFR2)
12. [x] **Traceability and final focused verification.** Run the renderer test command from `unit-test-instructions.md`; retain existing test configuration unless a demonstrated need requires a planned change. Generate Code Generation traceability and summarize changed files, decisions, test results, and any tests not run. (US-1412 FR1–FR5, NFR1–NFR3)

## Assumptions

- The existing `speckit:features` reader remains the source of feature, flow, task, archive, and active-feature state; no new persistence or data-model element is needed.
- Existing feature selection, archive, command, live-update, and agent-progress integrations are retained and reorganized rather than replaced.

## Traceability

| Plan steps | Requirement | Story |
|---|---|---|
| 2–3 | FR1 | US-1412 |
| 4–5 | FR2, FR3 | US-1412 |
| 6–7 | FR4, FR5 | US-1412 |
| 8–9 | NFR1, NFR3 | US-1412 |
| 10–11 | NFR2 | US-1412 |
| 1, 12 | All | US-1412 |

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
