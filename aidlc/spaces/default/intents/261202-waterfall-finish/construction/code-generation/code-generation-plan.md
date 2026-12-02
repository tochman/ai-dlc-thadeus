# Code Generation Plan: US-0310 Waterfall, finish what v0.3.35 left out

## Summary

- Builds: phase bars, gate-wait hatch at the real gate time, working/waiting/parked readout, folded pauses, bar-to-event click, live growth with attempt rows and jump markers, accessible bars
- Touches: `src/main/parsers/spans.js`, `src/renderer/Waterfall.jsx`, `src/renderer/Timeline.jsx`, `src/renderer/IntentDetail.jsx`, `src/renderer/theme.css`, `src/shared/locales/{sv,en}.json`, feature docs
- Tests: about 16 new tests (5 in `tests/main/spans.test.js`, 9 in `tests/renderer/Waterfall.test.jsx`, 2 in `tests/renderer/Timeline.test.jsx`), unit level, test first

## Design in brief

- `buildSpans` gains `phase` spans (first to last event with that `Phase` field) and an `eventKey` on every span: the `key` of the event that opened it (`<source>#<index>`, from `parsers/audit.js`). Gate spans keep their own times, so the view places the hatch where each gate was.
- `Waterfall` draws rows for `phase`, `stage`, `unit`, `agent` only (phases first, then the rest by start). Gate, question and park spans feed the hatch, the readout and pause folding. New props: `finished` (boolean) and `onEventClick(eventKey)`.
- Pauses: on a finished intent, gaps over 30 min where no span runs are cut out of the axis by a piecewise scale (each fold kept as a 16 px marker with its length). One toggle unfolds/refolds all.
- Live: while not finished, open bars end at `now`, ticked by a 1 s interval that stops when `finished` is true. Width transition only when `prefers-reduced-motion` is off.
- `Timeline` gets an optional `focusKey`: on change it adds that key to `openKeys`, clears filters that hide it, and scrolls the row into view. `IntentDetail` keeps the key in state and passes it on when a bar is clicked.
- Hatch stroke is `var(--waterfall-wait)`, defined in the LCARS palette in `theme.css`.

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

No data-model, repository or API layer changes: those contract steps do not apply. Business logic is `spans.js`; frontend is the three components.

## Steps

- [x] **Step 1** Structure: no new files beyond tests already present; set US-0310 to 🚧 In progress in `epic-03-audit-timeline.md` and `FEATURES.md`.
- [x] **Step 2** Runner: run `npx vitest run --project main tests/main/spans.test.js` and `npx vitest run --project renderer tests/renderer/Waterfall.test.jsx tests/renderer/Timeline.test.jsx`; both green before any change.
- [x] **Step 3** Business logic Red (`spans.test.js`): phase spans from the `Phase` field (FR1); `eventKey` on stage, gate, unit, agent and phase spans (FR5); two attempts keep their attempt numbers and the second opens at the jump (FR6.1, regression). Record the failing output.
- [x] **Step 4** Business logic Green: add phase tracking and `eventKey` in `buildSpans`.
- [x] **Step 5** Business logic Refactor: fold the hand-written unit/agent open/close loops into `openSpan`/`closeAt`; suite green.
- [x] **Step 6** Frontend Red (`Waterfall.test.jsx`): rows only for phase/stage/unit/agent, phases first (FR1); hatch placed at the gate span's start, fill from `var(--waterfall-wait)` (FR2, FR2.1); panel and accessible name read the wait (FR2, FR7); header shows working/waiting/parked from `timeShare`, parked kept out of waiting (FR3); a 2 h gap on a finished intent folds to a labelled marker and the toggle unfolds it, an unfinished intent never folds (FR4); clicking or Enter on a bar calls `onEventClick(eventKey)` (FR5); an open bar grows after the 1 s tick and stops when `finished` (FR6); two attempts give two labelled rows and a jump marker (FR6.1); bars have `tabIndex=0` and an `aria-label` (FR7); cost track regression kept (A2). Rewrite the old `0%` header test.
- [x] **Step 7** Frontend Green: rewrite `Waterfall.jsx` to the design above; add `--waterfall-wait` to `theme.css`; add the new `intents.waterfall.*` keys to `sv.json` and `en.json`.
- [x] **Step 8** Frontend Red (`Timeline.test.jsx`): a `focusKey` opens that event and scrolls it into view; a stage filter that hides it is cleared (FR5, A3). Red: `Tests 2 failed | 8 passed (10)` (no row expanded; stage filter kept `code-generation`).
- [x] **Step 9** Frontend Green: `focusKey` effect in `Timeline.jsx`; `IntentDetail.jsx` holds `focusKey`, passes `finished` to `Waterfall`. Green: Timeline 10/10; with IntentDetail, Waterfall, DiagonalViews, VelocityView 68/68.
- [x] **Step 10** Frontend Refactor: pull scale/fold math into small pure helpers inside `Waterfall.jsx`; ESLint and Prettier clean on changed files; suite green. `findGaps` and `foldedScale` are exported pure helpers; Prettier fixed two files; ESLint clean; targeted tests 28/28 (main) and 49/49 (renderer). Revision 1 (ponytail review): dropped `ROW_KINDS`, `reducedMotion()`, the duplicate fold title and the inline transition (now a `prefers-reduced-motion` CSS rule); phase spans built directly; `finished` computed once in `IntentDetail`; hatch uses the theme's `--coral`. Main 24/24, renderer 49/49, ESLint and Prettier clean.
- [x] **Step 11** Docs and traceability: tick met criteria of US-0310 (and US-0305's remaining ones) in the epic, keep 🚧 until Build and Test; write `code-summary.md` and `traceability.json`. US-0310 6/6 and US-0305 7/8 ticked (cost track is US-0065's).

## Traceability

| Requirement | Steps |
|---|---|
| FR1 | 3, 4, 6, 7 |
| FR2, FR2.1 | 6, 7 |
| FR3 | 6, 7 |
| FR4 | 6, 7, 10 |
| FR5 | 3, 4, 6–9 |
| FR6, FR6.1 | 3, 6, 7 |
| FR7 | 6, 7 |
| NFR1–NFR3 | 2, 7, 10 |
