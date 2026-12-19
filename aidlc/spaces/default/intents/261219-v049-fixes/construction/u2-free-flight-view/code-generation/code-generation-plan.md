# Code Generation Plan: U2 u2-free-flight-view (US-0099)

## Summary

- Builds: Free flight rows and detail on the intent view's own row and detail shell (exported `IntentRow`, new `DetailShell`), the token arm for free sessions, and a local Playwright screenshot suite with committed baselines and one npm script
- Touches: `src/renderer/IntentList.jsx`, `src/renderer/IntentDetail.jsx`, `src/renderer/FreeFlightView.jsx`, the sv/en locale files, `tests/renderer/FreeFlightView.test.jsx`, `tests/renderer/IntentList.test.jsx`, new `tests/visual/` with `playwright.visual.config.mjs`, `package.json` (one script)
- Tests: about 6 new or changed renderer unit tests (TDD) and 2 screenshot tests with committed baselines

Brownfield, TDD (Testing Contract: team, minimal strategy). Design: `inception/domain-design/components.md` (IntentViewShell, FreeFlightView, VisualTestSuite), ADR-004. Uses U1's free-session entry (`frameworkLinks`, per-turn data) as it now stands. LCARS look; all new text through `t()` in sv and en; no new dependency. `IntentDetail.test.jsx` stays green unchanged.

## Steps

- [x] Step 1: Runner check. Run the unit command from `unit-test-instructions.md` on the unchanged tree; it must pass before the first Red. (all)
- [x] Step 2: Shared row, Red. In `IntentList.test.jsx` / `FreeFlightView.test.jsx`: `IntentRow` is exported; a Free flight row renders through it (same `data-testid`s and classes as an intent row) with title, tool, branch, files, commits and cost. (FR2.1)
- [x] Step 3: Shared row, Green. Export `IntentRow` from `IntentList.jsx` with the props Free flight needs (chips passed in); render Free flight rows with it; delete `FreeRow`. Refactor while green.
- [x] Step 4: Detail shell, Red. In `FreeFlightView.test.jsx`: a free session's detail has the intent detail's header, arm and tab bar, with exactly the tabs Waterfall, Replay, Cost, Timeline, Turns, Files, Commits; no pipeline, units or velocity tab; no resume, park or archive action; framework turns show their intent or feature link. (FR2.2)
- [x] Step 5: Detail shell, Green. Cut `DetailShell` (frame, header, arm, tab bar; tabs, header data and token arm as props) out of `IntentDetail.jsx`; `IntentDetail` keeps its nine tabs through it, look and behaviour unchanged; build the free detail on it and delete `FreePanel`'s look-alike markup. Refactor while green; `IntentDetail.test.jsx` unchanged and green.
- [x] Step 6: Token arm, Red. In `FreeFlightView.test.jsx`: the token arm and token detail show a free session's tokens and cost as they do for an intent. (FR2.3)
- [x] Step 7: Token arm, Green. Feed the free session's tokens and cost to the shell's token arm and `TokenDetail`. Add any new text keys to sv and en. Refactor while green.
- [x] Step 8: Screenshot setup. Add `playwright.visual.config.mjs` (testDir `tests/visual`, snapshots under `tests/visual/__screenshots__`, fixed window size, `maxDiffPixelRatio` compare setting, workers 1) and the npm script `"test:visual": "electron-vite build && playwright test -c playwright.visual.config.mjs"`. The CI e2e run keeps `testDir: 'tests/e2e'`, so the visual suite never runs in CI. (FR4.2)
- [x] Step 9: Free flight screenshots, Red. In `tests/visual/freeFlight.visual.spec.js`, on one fixture project (reuse the stand-in helpers in `tests/e2e/standInTools.js` and the fixture approach of `tests/e2e/freeFlight.spec.js`): the Free flight list, and a free session detail beside an intent detail on the same fixture. First run without baselines fails. (FR4.1)
- [x] Step 10: Baselines. Run `npm run test:visual -- --update-snapshots`, look at each PNG, then run `npm run test:visual` green. Commit the baselines with the unit. (FR4.1, FR4.2, NFR4)
- [x] Step 11: Run the full unit command, ESLint and Prettier on the touched files, and `tests/main/i18nKeys.test.js`; all green.
- [x] Step 12: Code summary, traceability and source manifest (Step 5 files).

## Story traceability

| Requirement | Steps |
|---|---|
| FR2.1 | 2, 3 |
| FR2.2 | 4, 5 |
| FR2.3 | 6, 7 |
| FR4.1 (Free flight) | 9, 10 |
| FR4.2 | 8, 10 |
| NFR4 | 7, 11 |

Test configuration: existing `vitest.config.mjs` (`renderer` project) unchanged; new `playwright.visual.config.mjs` for the local screenshot suite only.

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
