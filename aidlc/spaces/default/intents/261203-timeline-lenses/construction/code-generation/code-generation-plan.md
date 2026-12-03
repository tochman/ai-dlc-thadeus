# Code Generation Plan: Timeline lenses (US-0307)

## Summary

- **Builds**: a pure `groupEvents()` that folds audit events into gate, review and jump groups, and a three-way LCARS switch (Compact, Timeline, Full) on the Timeline, saved as the `timelineLens` setting.
- **Touches**: new `src/shared/eventGroups.js`; changes `src/renderer/Timeline.jsx`, `src/main/settings.js`, `src/shared/locales/{sv,en}.json`, `src/renderer/theme.css`.
- **Tests**: new `tests/main/eventGroups.test.js` (group kinds, open gate, missing invalidated list, idempotence, NFR1 timing on the real spec-kit audit); extended `tests/main/settings.test.js` and `tests/renderer/Timeline.test.jsx` (each lens, kept filters, saved lens, focus in Compact).

## Steps

1. [x] **Runner** — no new config. Unit commands: `npx vitest run --project main tests/main/eventGroups.test.js tests/main/settings.test.js` and `npx vitest run --project renderer tests/renderer/Timeline.test.jsx`. (all)
2. [x] **Business logic — Red**: `tests/main/eventGroups.test.js` with 7 tests: gate approved (takes in QUESTION_* of the stage, wait in summary), gate rejected, gate open at the end, review run `NOT-READY → READY` split by a gate, jump with invalidated count, jump with the field missing (0), same result twice. Plus NFR1: `groupEvents` + filter on `261119-spec-kit-framework` audit under 100 ms (pattern from `tests/main/spans.test.js:169`). Record the failing output. (FR1, NFR1, NFR3)
3. [x] **Business logic — Green**: `src/shared/eventGroups.js` exports `groupEvents(events)` → `[{kind, stage, events, startMs, endMs, summary}]`; one pass over the time-ordered list; events outside any group are left out (the caller keeps them as single rows). Header `US-0307 FR1`. (FR1)
4. [x] **Business logic — Refactor** with the tests green. (FR1)
5. [x] **Settings — Red**: 2 tests in `tests/main/settings.test.js`: a valid `timelineLens` is kept; an unknown value is dropped. (FR3)
6. [x] **Settings — Green**: export `TIMELINE_LENSES = ['compact','timeline','full']` and whitelist `timelineLens` in `sanitize()`. (FR3)
7. [x] **Frontend — Red**: in `tests/renderer/Timeline.test.jsx`, 7 tests: switch renders three buttons with Timeline pressed by default; Compact shows one `timeline-group` row per group and expands to its events on click, noise hidden; Full shows all events, no noise checkbox, gutter marks on grouped rows; a group shows whole when one event matches the type filter (A2); filters kept across lens changes; lens read from `getSettings` and saved with `setSettings({timelineLens})`, a failed read falls back to Timeline and logs; `focusKey` in Compact opens the holding group. (FR2, FR3, FR4, A2, NFR3)
8. [x] **Frontend — Green**: `Timeline.jsx` gets the `lens` state and switch (`timeline-lens-<id>` buttons, pattern from `VelocityView.jsx:345`), a Compact row list built from `groupEvents` over the filtered events (still one virtualizer), the Full gutter as a CSS class on grouped rows, the scroll anchor kept on switch, the setting read and saved the useFold way. (FR2, FR3, FR4, NFR2)
9. [x] **Frontend — i18n and style**: keys `intents.timeline.lens.{label,compact,timeline,full}` and group summary keys in both `sv.json` and `en.json`; LCARS styles for group rows and gutter in `theme.css`. (FR4)
10. [x] **Frontend — Refactor** with the tests green; ESLint and Prettier clean on the changed files. (all)
11. [x] **Documentation and traceability**: `code-summary.md`, `traceability.json`. (all)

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

Layers not in this change: data model, repository and API (no database or endpoint; the settings whitelist is covered under step 5).
