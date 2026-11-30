## Summary

- Builds: Go back here (US-0511) on stage rows and Fix this (US-0512) on review findings and error rows; both type one line into the agent tab, never submitted
- Touches: new src/shared/quoted.js, src/shared/fixRequest.js, src/renderer/useAgentAvailability.js, src/renderer/GoBackDialog.jsx; changes ResumeButton, Pipeline, StoryComments, Timeline, locales
- Tests: about 30 unit and renderer tests over 5 new or extended test files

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

No data model, repository or API layer changes: renderer and shared code only. TDD runs on business logic (shared helpers) and frontend behaviour.

### Shared (in feat/US-0511)

1. [x] Check the runner: the US-0511 command in unit-test-instructions.md runs (Red at first).
2. [x] Red, Green: move `quoted()` to `src/shared/quoted.js`; planChange.js re-exports it, so PlansView, PlanChange and PlanDesigner keep working (FR0.1).
3. [x] Red, Green, Refactor: `useAgentAvailability()` in `src/renderer/useAgentAvailability.js`, built on `workBlockOf`, `blockReason` and `missingCommandReason`; ResumeButton uses it, so the words stay the same (FR0).

### US-0511 Go back here (feat/US-0511)

4. [x] Spike (FR1): read `aidlc-jump.ts` and the skill's flags for Claude Code and opencode; write the working command form into US-0511's notes before the build.
5. [x] Red, Green: `goBackLine(stage, unit, instruction)` builds the line with `quoted()` (FR3, FR3.1, FR5, NFR3).
6. [x] Red, Green: Pipeline offers Go back here on done, waiting and running stages, not on skipped ones (FR2); unavailable with the FR0 reason (FR4).
7. [x] Red, Green: GoBackDialog (LcarsDialog) with an instruction field and a preview labelled as the app's expectation, narrowed to the chosen unit (FR3, FR3.1, FR3.2). Confirm types the line with `submit: false`.
8. [x] Red, Green: a STAGE_JUMPED for that stage within 10 minutes of the confirm shows the invalidated artifacts it names; no notice when it names none (FR6).

### US-0512 Fix this (feat/US-0512)

9. [ ] Red, Green: `src/shared/fixRequest.js` with `reviewPath(files, stage, round)` (two-digit name, newest-file fallback, none) and `errorLine(text)` (one line, at most 300 characters) (FR7, FR7.1, FR8, FR11). `reviewFile()` in StoryComments uses `reviewPath`, so there is one rule.
10. [ ] Red, Green: Fix this on each standing NOT-READY finding, and Open the review into the artifact reader (FR7, FR9); unavailable with the FR0 reason (FR10).
11. [ ] Red, Green: Fix this on ERROR_LOGGED rows in the Timeline (FR8, FR10).

### Both

12. [x] i18n keys in sv.json and en.json (NFR1); kebab-case `data-testid`s and the LCARS look (NFR2).
13. [x] Refactor with the targeted tests green; ESLint and Prettier clean (NFR4).
14. [ ] Feature docs: both stories 🚧 at the start, ✅ at the end, "for v0.3.35".

## Story-to-Code Traceability

| Plan Step | Requirements | Story |
|-----------|-------------|-------|
| 1–3 | FR0, FR0.1 | shared |
| 4–8 | FR1–FR6, NFR3 | US-0511 |
| 9–11 | FR7–FR11 | US-0512 |
| 12–14 | NFR1, NFR2, NFR4 | both |
