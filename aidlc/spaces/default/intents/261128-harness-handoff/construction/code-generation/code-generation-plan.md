# Code Generation Plan — US-0807

## Summary

- Builds: safe, visible resume handoff between every configured harness, with per-harness attribution.
- Touches: park/resume service and IPC, harness command selection, intent and audit views, attribution parsers, translations, and focused tests.
- Tests: approximately 10–15 focused unit/component tests across the touched components.

## Implementation Plan

- [x] **Step 1 — Establish baseline.** Inspect the current implementations and relevant tests; run the existing suite before edits as required for this brownfield project. Confirm the focused test runner/configuration is already available; do not change it unless necessary.
- [x] **Step 2 — Confirm focused test command.** Run the exact command in `unit-test-instructions.md` on the unchanged tree and use it for the Red/Green/Refactor cycles.
- [x] **Step 3 — Business logic, Red.** Add failing tests for harness-specific resume command selection, parked-intent validation, and preventing an unpark or terminal command when the source is still working or the destination has no usable resume command. Cover a happy path and error/edge paths.
- [x] **Step 4 — Business logic, Green and Refactor.** Implement only what is needed in `src/shared/harnesses.js` and `src/main/intentPark.js` (or the smallest existing equivalent) to pass the tests; preserve the recorded parked stage and leave state unchanged on refusal.
- [x] **Step 5 — Data access and audit, Red.** Add failing tests for retaining source/destination harness provenance in the intent data and audit history, including consistency between the latest recorded switch and the one-line intent status.
- [x] **Step 6 — Data access and audit, Green and Refactor.** Implement the smallest changes in `src/main/projectService.js` and relevant audit/cost/velocity/activity parsing paths; attribute each harness's work without changing unrelated intent or usage data.
- [x] **Step 7 — IPC and bridge, Red.** Add failing boundary tests for park/resume requests, active-source blocking, unsupported destination handling, and returning errors without partially changing the intent.
- [x] **Step 8 — IPC and bridge, Green and Refactor.** Wire the validated behavior through `src/main/ipc.js` and `src/preload/index.js`, keeping the existing named IPC boundary and error-as-value behavior.
- [x] **Step 9 — Renderer, Red.** Add failing component tests for choosing each configured destination from Resume and the agent dialog, showing the latest handoff line on the intent and switch events in the audit timeline, and keeping controls keyboard reachable and status understandable without color.
- [x] **Step 10 — Renderer, Green and Refactor.** Update `src/renderer/ResumeButton.jsx`, `src/renderer/AgentDialog.jsx`, and the relevant intent/timeline views with the LCARS patterns; translate every new string in both locale files.
- [x] **Step 11 — Attribution and regression coverage.** Add or extend focused tests proving Cost, Velocity, and Activity retain each configured harness's contribution, including the existing opencode activity path from US-0058; run the focused command and relevant full suite.
- [x] **Step 12 — Documentation and traceability.** Update only the US-0807 feature documentation if implementation changes its status/acceptance criteria at the appropriate later workflow point; complete the code summary and requirement traceability. Feature status remains unchanged at this stage; code summary and traceability are complete.

The source-level test additions above belong in the existing focused test files listed in `unit-test-instructions.md` where practical. Do not add a second implementation or duplicate a module when an existing service/parser owns the behavior.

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
  "input_sha256": "sha256:27b0bf5fba09abdee807069e41f81392475dae6e70ec58b2f3d7c199cc23e0ad",
  "contract_sha256": "sha256:816435a0064c674aff7cf3a4f97d27bd037c7ba9e9054cb628d7520eb1f4a0f3"
}
```
