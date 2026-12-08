# Code Generation Plan: US-1507, an LCARS Free flight list

Requirements: `inception/requirements-analysis/requirements.md`. Branch `feat/US-1507`. Files: `src/renderer/FreeFlightView.jsx`, `src/renderer/theme.css`, `src/main/freeSessions.js` (title only), `src/shared/locales/sv.json` and `en.json`, and their tests. No new dependency, no new component file unless the drawer row needs one. Build each step test first.

- [x] **S0 (FR8, test first):** in `tests/main/freeSessions.test.js`, a session with one AI-DLC turn (`/aidlc` command) and several free turns is not listed, a session with a Spec Kit turn is not listed, and a session with only free turns is. Change the existing test that expects a mixed session to be listed ('FR1.1: a mixed session shows…', ~:102) to expect it left out. Then change `src/main/freeSessions.js:306` to skip any session where some turn's kind is not `free`. Check that the project total (`free-flight-total`) sums only listed sessions.
- [x] **S1 (NFR2, test first):** in `tests/main/freeSessions.test.js`, a session without a saved title returns `title: null`, not the "date time · branch" stamp. Then remove the `stamp()` default from `src/main/freeSessions.js`. Update any existing test that expected the stamp.
- [x] **S2 (FR1, test first):** in `tests/renderer/FreeFlightView.test.jsx`, the sessions render as rows inside `ListDrawer` (`Lcars.jsx`) with the intents classes: `ul.intent-rows` with `role="listbox"`, each `li.lcars-e-rise` with `stagger(n)` holding a `button.intent-row` with `.intent-row-top` (`.intent-slug`, `.intent-cost`) and `.intent-row-meta`. The first session is selected on open (`is-selected`, `aria-selected`). Clicking a row shows that session's `SessionDetail` (turns, files, commits) beside the drawer, as `IntentList` does. Then rebuild `FreeFlightView.jsx` that way, replacing the `.lcars-card` per session. Follow `IntentList.jsx` for markup, keyboard and selection. Keep Open (resume) and the total; keep the `free-flight-session`, `free-flight-open` and `free-flight-total` testids.
- [x] **S3 (FR3, FR4, FR5, test first):** the row title is the saved title, otherwise the start time to the second (`HH:MM:SS`, local time). The meta line shows the date, coding tool, branch, turn count and first changed file, joined with " · ", each through `t()` where it carries words. The branch appears once. Two sessions in the same minute on the same branch get different titles. Order stays newest first. The title starts at the left (no right alignment).
- [x] **S4 (FR6, test first):** a session with `cost: null` shows "–" in `.intent-cost` with the same tooltip key the intents list uses. A session with a cost shows `formatUsd(cost)`.
- [x] **S5 (FR2):** in `theme.css`, give `.free-flight-view` the `.features-view` rule (`flex: 1; min-height: 0; overflow: auto`, or the grid that `IntentList`'s parent uses, so the drawer and detail scroll on their own). Add a renderer test that the section has the class the rule hangs on. Check by eye in the built app with `npm run perf`'s test project if time allows; otherwise name it as a hand check.
- [x] **S6 (FR7):** new keys in `sv.json` and `en.json`; `tests/main/i18nKeys.test.js` stays green.
- [x] **S7:** run the changed test files, then `npx vitest run --project renderer`, ESLint and Prettier on the changed files. Commit on `feat/US-1507`. Do not push.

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
  "input_sha256": "sha256:d8347a1726267a8894545f9b48ef3b22f5d772b2a0e13fcc736e8c0259713e5d",
  "contract_sha256": "sha256:9e2cfcb01d34805ed1dda6749d90ccfe6f13cb5522926b4a2cbed198e73594ac"
}
```
