# Code Generation Plan: intent spans, finish what v0.3.35 left out (US-0309)

## Summary

- **Builds:** gate, question and park spans with `gateWaitMs`, attempt spans for jumps and redos, a working/waiting/parked `timeShare`, and `stateAt` checked against a real state file.
- **Touches:** `src/main/parsers/spans.js`; `tests/main/spans.test.js`; new fixtures under `tests/fixtures/audit/spans/` (one per case, plus a copy of the spec-kit audit shard and its state file); feature docs.
- **Tests:** about 20 new unit tests in `tests/main/spans.test.js` (fixture cases, `timeShare`, `stateAt`, robustness) plus one 50 ms performance test on the large shard.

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

Only the business-logic layer applies: `spans.js` is a pure parser. No data model, repository, API or frontend change (UI is US-0310).

## Steps

- [ ] **Step 1** Branch `feat/US-0309` from the pushed `main`; set US-0309 to 🚧 in the docs (step 13 lists where).
- [ ] **Step 2** Runner check: vitest 5.1.0 (`vitest.config.mjs`, project `main`); the scoped command is in `unit-test-instructions.md`.
- [ ] **Step 3** Fixtures (FR2): one small audit file per case under `tests/fixtures/audit/spans/` (stage, gate wait, question with Id, question without Id, park, backward jump, redo, overlapping dispatches, unfinished dispatch, two shards), each with its expected spans in the test. Copy the `261119-spec-kit-framework` audit shard and its `aidlc-state.md` in as `spec-kit/`. Read the shard first to confirm the event names it uses.
- [ ] **Step 4** Red, wait spans (FR1.1–FR1.3, FR1.5): tests that `buildSpans` returns `gate` spans and the stage's `gateWaitMs`, `question` spans paired by `Question Id` or by the next answer in the stage, `park` spans, and open spans ending at the last event with `open: true`. Record the failing output.
- [ ] **Step 5** Green: add the gate, question and park spans to `buildSpans`.
- [ ] **Step 6** Red, attempts (FR1.4): a backward `STAGE_JUMPED` and a redo give a second stage span with `attempt: 2`; the first keeps its times. Record the failing output.
- [ ] **Step 7** Green: open a new attempt span when a stage starts again after it closed or was jumped away from.
- [ ] **Step 8** Red, `timeShare(span, spans)` (FR3): parts `working`, `waiting`, `parked` sum to the span's length; overlapping waits count once; park is not waiting; old one-argument call still works. Record the failing output.
- [ ] **Step 9** Green: merge the wait intervals inside the span, subtract park time, rest is working.
- [ ] **Step 10** Red/Green, `stateAt` (FR4) and robustness (NFR2): at the last event of the spec-kit shard, each stage's status matches its `aidlc-state.md`; unknown events and blocks without a timestamp do not throw. Fix test-first if a test fails.
- [ ] **Step 11** Performance (NFR1): `buildSpans` on the spec-kit shard runs in under 50 ms (parsing excluded, best of three runs).
- [ ] **Step 12** Refactor with the suite green; existing `spans`, `workingAgents` and `Waterfall` tests unchanged and green (NFR5); `spans.js` line coverage at least 90% (NFR4); ESLint and Prettier on the changed files.
- [ ] **Step 13** Docs: US-0309 ✅ with its ticked criteria in `docs/features/epic-03-audit-timeline.md`, the epic status line, the `docs/FEATURES.md` row and the Progress table in `docs/releases/0.3.36.md`. Write `code-summary.md` and `traceability.json`.

## Story traceability

| Step | Requirement |
|---|---|
| 3 | FR2 |
| 4–5 | FR1.1, FR1.2, FR1.3, FR1.5 |
| 6–7 | FR1.4 |
| 8–9 | FR3 |
| 10 | FR4, NFR2 |
| 11 | NFR1 |
| 12 | NFR3, NFR4, NFR5 |
