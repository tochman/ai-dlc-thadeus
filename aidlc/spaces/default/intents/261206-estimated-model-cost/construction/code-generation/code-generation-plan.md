# Code Generation Plan — US-0090 Estimated cost for unpriced models

## Summary

- Builds: an estimated price for any model missing from the rate table, marked as an estimate in Cost and Velocity
- Touches: src/main/reprice.js, src/main/parsers/opencodeUsage.js, src/main/parsers/teamInsights.js, src/renderer/CostTab.jsx, src/renderer/VelocityView.jsx, src/renderer/format.js, src/shared/locales/{sv,en}.json
- Tests: about 8 new unit tests (5 main, 3 renderer), TDD

## Root cause

`priceTokens(model, tokens, rates)` in `src/main/reprice.js` returns `null` when `normalizeModel` finds no exact row. `repriceMap` skips the model, `repriceModel` returns `currentUsd: null`, and `opencodeUsage.js` / `speckitTokens.js` turn it into `0`. So opencode models and new Claude models show no cost. Fix it once in `reprice.js`, where all of these callers go through.

## Price rule (estimate)

`estimateRate(model, rates)` in `reprice.js`:
1. The model name contains `opus`, `sonnet` or `haiku`: use the highest-priced row of that family in the table.
2. Anything else (opencode models such as gpt-, gemini-, qwen-, etc.): use the `sonnet` family rate as the default.
3. If the table has no row for that family: return `null` (the cost still shows as missing).

`// ponytail: family keyword match, a per-provider table if estimates are too far off.`

## Steps

- [x] Step 1: Verify the runner: `npx vitest run --project main tests/main/reprice.test.js` passes as it is. (all ACs)
- [x] Step 2: Business logic, Red. In `tests/main/reprice.test.js`, add tests for: an unknown Claude model (`claude-opus-9`) priced from the opus family and marked estimated; an opencode model (`gpt-5`) priced at the sonnet default and marked estimated; a priced model unchanged and not estimated; an empty table giving `null`. Record the failing output. (AC1, AC2, AC4)
- [x] Step 3: Business logic, Green. Add `estimateRate`. Add `priceTokensDetailed(model, tokens, rates)` → `{ usd, estimated }`, and keep `priceTokens` returning the number (now using the estimate). `repriceMap` adds an `estimated: [models]` list beside `missing`. `repriceModel` returns `source: 'estimate'` when estimated. (AC1, AC2, AC4)
- [x] Step 4: Callers, Red then Green. In `tests/main/opencodeUsage.test.js`, an opencode row with recorded cost 0 and an unpriced model gets a cost above 0 with `estimated: true`. In `tests/main/velocity.test.js`, a group with estimated cost carries `estimated: true`. Then implement this in `opencodeUsage.js` and `teamInsights.js`. (AC1, AC3)
- [x] Step 5: Refactor with the main tests green.
- [x] Step 6: Frontend, Red. In `tests/renderer/CostTab.test.jsx`, an estimated model shows the price-from text "estimate" and the total carries the estimate mark. In `tests/renderer/VelocityView.test.jsx`, an estimated cost cell shows the estimate mark and the title text. A confirmed cost shows no mark. (AC3, AC4)
- [x] Step 7: Frontend, Green. `format.js`: `formatUsd(usd, { estimated })` prefixes `≈` and gives an estimate title through `t()`. Use it in `CostTab.jsx` (total, per-model rows, price-from column via `cost.reprice.source.estimate`) and in `VelocityView.jsx` (cost and per-story cells). Keep the LCARS look. (AC3)
- [x] Step 8: i18n. Add `cost.reprice.source.estimate` and `cost.estimate.tip` to both `sv.json` and `en.json`. `tests/main/i18nKeys.test.js` checks they match. (AC5)
- [x] Step 9: Refactor with the scoped tests green. Prettier and ESLint run on the changed files. (AC6)
- [x] Step 10: Write `code-summary.md` and `traceability.json` in this record folder. Header comments name `US-0090`.

## Assumptions

- Step 3 adds an `estimated` flag to the cost results (`repriceMap.estimated`, opencode rows, velocity groups). The acceptance criteria ask for estimates to be marked, but nothing names the field.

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
