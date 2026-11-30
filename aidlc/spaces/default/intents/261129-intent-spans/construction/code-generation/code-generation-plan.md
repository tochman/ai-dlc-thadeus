## Summary

- Builds: a pure `src/main/parsers/spans.js` module that turns audit events into spans (intent, stage, unit, agent) with start/end times, plus `timeShare` and `stateAt(t)`, and rewrites `workingAgents` on top of it; adds `detail.spans` to `loadIntentDetail`.
- Touches: `src/main/parsers/spans.js` (new), `src/main/projectService.js` (add spans to buildDetail and rewrite workingAgents), `tests/main/spans.test.js` (new), `tests/fixtures/audit/spans/` (new fixtures).
- Tests: 5-8 tests per component (standard strategy), covering each requirement and edge cases; NFR2 90% line coverage for the new module.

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

## Implementation plan"

### Step 1: Project structure and production configuration skeleton
- [x] Create `src/main/parsers/spans.js` with module skeleton and exports (buildSpans, timeShare, stateAt, workingAgents wrapper)
- [x] Ensure no `fs` or Electron imports (NFR1)

### Step 2: Verify test runner and record exact unit-scoped command
- [x] Confirm vitest runs `tests/main/spans.test.js` in isolation

### Step 3: Business logic — buildSpans (Red)
- [x] Write failing tests for buildSpans: intent, stage, unit, agent spans with start/end times
- [x] Write failing tests for timeShare (parts summing to span length)
- [x] Write failing tests for stateAt(t) returning stage status at time t
- [x] Write failing tests for unknown events and blocks without timestamp (no throw)
- [x] Write failing tests for overlapping and unfinished dispatches
- [x] Write failing tests for two interleaved shards

### Step 4: Business logic — buildSpans (Green)
- [x] Implement buildSpans parsing audit events into spans
- [x] Implement timeShare
- [x] Implement stateAt(t)
- [x] Handle unknown events and timestampless blocks gracefully

### Step 5: Business logic — buildSpans (Refactor)
- [x] Refactor while tests stay green

### Step 6: Rewrite workingAgents on top of buildSpans
- [x] Rewrite workingAgents to use buildSpans internally
- [x] Ensure existing workingAgents tests pass unchanged

### Step 7: Add detail.spans to loadIntentDetail
- [x] Modify buildDetail in projectService.js to add `spans: buildSpans(events)` to the detail object

### Step 8: Fixtures
- [x] Create audit fixtures under `tests/fixtures/audit/spans/` covering: stage, gate wait, questions with/without Question Id, park, backward and redo jumps, overlapping and unfinished dispatches, two interleaved shards

### Step 9: Environment/build configuration
- [x] N/A — no new build config needed

### Step 10: Documentation and traceability
- [x] Create traceability.json
- [x] Update code-summary.md after build
path: aidlc/spaces/default/intents/261129-intent-spans/construction/code-generation/code-generation-plan.md