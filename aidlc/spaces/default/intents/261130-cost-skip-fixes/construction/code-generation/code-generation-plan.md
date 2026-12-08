# Code Generation Plan: cost and skip fixes

## Summary

- **Builds:** US-0065 (Waterfall cost track shows this intent's cost, nothing when there are no readings), US-0066 (PlanDesigner types one `--skip a,b` line for every stage turned off; dashed stages clear when the state records the skip), and two US-0512 test gaps (tooltip placement, a 2,000-character multi-line error for `errorLine`).
- **Touches:** `src/renderer/Waterfall.jsx`, `src/renderer/IntentDetail.jsx`, `src/renderer/PlanDesigner.jsx`; tests in `tests/renderer/Waterfall.test.jsx`, `tests/renderer/PlanDesigner.test.jsx`, `tests/main/fixRequest.test.js`; feature docs.
- **Tests:** targeted vitest run of the three test files, then ESLint and Prettier on the changed files.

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
  "input_sha256": "sha256:88a731b4ee7244a446aff4ca6ed5dc5172b18032c5eb29d520ce15f5f12b868b",
  "contract_sha256": "sha256:0753d09afb0bc3b53aaf639e33074da4c539985c42e493c67138981db2bcb87b"
}
```

Layers that apply: business logic (`errorLine`) and frontend behaviour (Waterfall, PlanDesigner). No data model, repository or API change.

## Steps

1. Runner check: vitest 5.1.0 is set up (`vitest.config.mjs`); the scoped command is in `unit-test-instructions.md`.
2. **US-0065 Red:** in `Waterfall.test.jsx`, give the Waterfall one intent's cost entry (`{ total: { usd, currentUsd } }`, as `IntentDetail` computes it) and expect the track to show its formatted cost; with `null` or an entry without a number, expect no track. Record the failing output.
3. **US-0065 Green:** `costTotal` reads `cost.total.usd` from the intent's entry and the track shows `formatCostPair(cost.total)`; `IntentDetail` passes `intentCost` instead of the whole ledger.
4. **US-0065 Refactor:** remove the `perIntent` lookup from `Waterfall`; suite green.
5. **US-0066 Red:** in `PlanDesigner.test.jsx`, in flight, turn off two stages and expect the second type call to be one line `<command> --skip a,b` without Enter; expect a dashed stage to clear when the stage map (after `onConfigChanged` reload or a new `stages` prop) shows it as `SKIP`. Record the failing output.
6. **US-0066 Green:** `skipStages` types the whole pending set as one line; dashed stages that the stage map now records as `SKIP` drop out of `skipped`.
7. **US-0066 Refactor:** suite green.
8. **US-0512 gaps:** a test that a 2,000-character multi-line error gives one line of 300 characters with no line breaks; a test that the Fix this tooltip sits next to its button (read the placement in `Timeline.jsx` / `StoryComments.jsx` first). These cover behaviour that exists, so they may pass at once; any failure is fixed test-first.
9. ESLint and Prettier on the changed files.
10. Docs: US-0065 and US-0066 to 🚧 when the build starts and ✅ when done, ticks, epic status line, `FEATURES.md` row, release plan `docs/releases/0.3.36.md`. Write `code-summary.md` and `traceability.json`.

## Story traceability

| Step | Story |
|---|---|
| 2–4 | US-0065 |
| 5–7 | US-0066 (US-0907 criterion 3) |
| 8 | US-0512 |
