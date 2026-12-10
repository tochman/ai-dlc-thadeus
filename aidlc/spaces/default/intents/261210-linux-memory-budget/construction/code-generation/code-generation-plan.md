# Code Generation Plan: US-0094

## Summary

- Builds: brings the app's idle memory in main back under the Linux budget (381 MB) after US-1506, with the budget unchanged
- Touches: `src/renderer/FreeFlightView.jsx`, `src/main/freeShareCache.js`; tests in `tests/renderer/FreeFlightView.test.jsx` and `tests/main/freeShareCache.test.js`
- Tests: 2 to 4 new tests (renderer and main), plus a local before-and-after perf measurement

Story: `docs/features/epic-00-fixes.md` US-0094. Evidence: CI perf logs. US-1505's PR measured main 203.8 + renderer 176.4 = 380.28 MB; US-1506's PR measured main 223.7 + renderer 176.4 = 400.13 MB. The whole increase is in main. The perf run (`npm run perf:check -- --steady`) opens no views; it samples at idle on a fixture of about 120 intents and 100 MB of journals.

## Steps

- [x] Step 1: Baseline. Run `npm run perf:check -- --steady` locally on the unchanged tree and note main and renderer memoryMb. On macOS the figures are relative; the comparison is before against after.
- [x] Step 2: Red (cause b). In `tests/renderer/FreeFlightView.test.jsx`: rendered with `hidden`, the view does not call `freeFlight.frameworks` (or the share); rerendered with `hidden={false}`, it calls `frameworks` once. Record the failing run.
- [x] Step 3: Green. In `FreeFlightView.jsx`, load frameworks (and the share) only once the view is shown, and only once per showing.
- [x] Step 4: Red (cause a). In `tests/main/freeShareCache.test.js`: with no `indexDir`, a second `cachedTurns` call after a journal changed but kept its old size and modified time returns the new turn, because no turns are held in memory between calls. Record the failing run.
- [x] Step 5: Green. Remove the module-level `caches` Map from `freeShareCache.js`, so each call builds its map fresh and repeat loads come from the on-disk index (`indexDir`). Adjust the existing cache tests that relied on memory between calls so they use `indexDir`, keeping what they check.
- [x] Step 6: Refactor while green. Run `npm run perf:check -- --steady` again and record main and renderer memoryMb against Step 1. When main is not clearly lower, say so in the code summary rather than changing the budget.
- [x] Step 7: ESLint and Prettier on the changed files.
- [x] Step 8: Set US-0094 to ✅ Done in its marker, the epic Status line and the FEATURES.md row, and tick its met criteria (on the fix branch).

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
