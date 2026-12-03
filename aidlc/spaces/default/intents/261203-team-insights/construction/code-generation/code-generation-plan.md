# Code Generation Plan: US-1307 Insights for a team

## Summary

- Builds: a "Group by" choice (Team, Machine, Me, Person) and a Good patterns panel in the Velocity view, plus the project setting "Show figures per person"
- Touches:
  - New: `src/main/parsers/teamInsights.js`
  - Changed: `git.js` (author in `mergedPrLog`), `aiShare.js` (author in `parseMergedPrs`), `ipc.js` (new `project:teamInsights`), `preload/index.js`, `settings.js` (`teamPerPerson`), `ProjectSettingsView.jsx`, `VelocityView.jsx`, `sv.json`/`en.json`, CSS
- Tests: about 10 unit tests (`tests/main/teamInsights.test.js`), 2 parser tests in the existing aiShare tests, 1 settings test, and about 6 component tests (`tests/renderer/TeamInsights.test.jsx`)

## Design

- `mergedPrLog` format becomes `%H%x09%cI%x09%ae%x09%an%x09%s`. `parseMergedPrs` returns `author: {email, name}`. `loadAiShare` takes the author from the fresh parse, so cached entries need no rewrite.
- `parsers/teamInsights.js` is pure, so the renderer can import it as it does `parsers/aiShare.js`:
  - `intentRows({intents, perIntent, machines, prs, rework, hints})`: one row per intent with
    - its stories
    - its machine hosts (from `shardCosts`, FR1.1)
    - its author: the merged PR of its first story (A1), else null meaning "not merged yet" (FR1.2)
    - its cost, rework cost, models, scope and savings hint count
  - `groupRows(rows, by, me)` with `by` set to `team`, `machine`, `me` or `person`. Each group returns intents, cost, rework cost and share, cost per story, hint count and AI share from `rollUpAiShare` over its PRs (FR1.3).
    - An intent that ran on two machines counts in both machine groups. `ponytail:` the cost is not split per machine.
  - `goodPatterns(rows)` takes the lowest third of finished intents by rework share and by cost per story (A3). It counts their models and scopes, and returns `{enough: false}` below 3 finished intents (FR3). Rows carry no author here, so no person can be named.
- IPC `project:teamInsights` reuses the loaders already used by velocity, rework, savings and AI share. It returns `{rows, me, perPerson}`.
  - `me` comes from `git config user.email` (FR2.1).
  - `perPerson` is `getProjectSettings(root).teamPerPerson === true` (FR2).
  - Nothing is written (FR4).
- Rule pack: the cost rule pack is kept per space, not per intent. The panel shows its current state (on or off) once, from `costRulesStatus`. `ponytail:` add a per-intent record if the team asks for one.
- `VelocityView.jsx`:
  - Group by pills (`Block`, `velocity-group`, `velocity-group-${by}`).
  - Person is shown only when `perPerson` is on. The choice is kept per project in renderer state (A4).
  - One block row per group, and the Good patterns panel.

## Steps (TDD: Red, then Green, then Refactor for each layer)

- [x] Step 1: Project structure. No new dependency. The new module sits beside `parsers/aiShare.js`.
- [x] Step 2: Runner check. Run `npx vitest run tests/main/teamInsights.test.js tests/main/aiShare.test.js tests/renderer/TeamInsights.test.jsx`. (NFR1)
- [x] Step 3: Repository Red. Write failing tests for:
  - `parseMergedPrs` returning the author (FR1.2)
  - the `teamPerPerson` setting, off by default and booleans only (FR2)
- [x] Step 4: Repository Green. Change the `mergedPrLog` format, `parseMergedPrs`, the author merge in `loadAiShare`, and `sanitizeProject`.
- [x] Step 5: Repository Refactor, with the suite green.
- [x] Step 6: Business logic Red. Write failing tests in `tests/main/teamInsights.test.js` for:
  - `intentRows`: machines, author, "not merged yet" (FR1.1, FR1.2)
  - `groupRows` for team, machine, me and person, with the same figures in each group (FR1, FR1.3, FR2.1, FR2.2)
  - `goodPatterns`: the lowest third, fewer than 3 intents, and no author in its output (FR3)
- [x] Step 7: Business logic Green. Implement `parsers/teamInsights.js`.
- [x] Step 8: Business logic Refactor, with the suite green.
- [x] Step 9: API Red, then Green. Add a handler test that a project without the setting gets `perPerson: false` and that nothing is written. Add `project:teamInsights` and `getTeamInsights` in preload (FR2, FR4).
- [x] Step 10: Frontend Red. Write failing tests in `tests/renderer/TeamInsights.test.jsx` for:
  - the pills, with Person hidden while the setting is off (FR1, FR2)
  - one block row per group (FR1.3)
  - the Good patterns panel and its "not enough data yet" text (FR3)
  - the setting's checkbox in Project settings (FR2)
- [x] Step 11: Frontend Green.
  - Add the pills, group rows and panel to `VelocityView.jsx`.
  - Add the checkbox to `ProjectSettingsView.jsx`.
  - Add i18n keys `velocity.group.*`, `velocity.patterns.*` and `projectSettings.teamPerPerson*` in sv and en.
  - Add LCARS CSS (FR5).
- [x] Step 12: Frontend Refactor, with the suite green. Run ESLint and Prettier on the touched files.
- [x] Step 13: Environment and build. Nothing to change.
- [x] Step 14: Documentation and traceability. Header comments name `US-1307 FRn`. Write `code-summary.md` and `traceability.json`.

## Story traceability

| Step | Requirements |
|---|---|
| 3–5 | FR1.2, FR2 |
| 6–8 | FR1, FR1.1–FR1.3, FR2.1, FR2.2, FR3 |
| 9 | FR2, FR4 |
| 10–12 | FR1, FR1.3, FR2, FR3, FR5 |
| 2, 12, 14 | NFR1 |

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

The data model layer does not apply: nothing new is stored (FR4).
