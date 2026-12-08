# Code Generation Plan: US-0306 Live unit graph

## Summary

- **Builds:** a live Units tab. Nodes show their state, stage, agent and a running clock. Edges pulse when work is handed on. Rework shows as a back arrow with a count. A side panel opens per unit. The graph can be panned, zoomed, fitted, explored on a minimap and moved through by keyboard.
- **Touches:** `src/main/parsers/units.js`, `src/main/projectService.js`, `src/renderer/BoltDag.jsx`, `src/renderer/IntentDetail.jsx`, `src/renderer/theme.css`, `src/renderer/i18n/sv.json`, `src/renderer/i18n/en.json`, `docs/features/epic-03-audit-timeline.md`, `docs/FEATURES.md`, `docs/releases/0.3.39.md`.
- **Tests:** `tests/main/units.test.js` (main project) and `tests/renderer/BoltDag.test.jsx` (renderer project, new).

## Design in brief

- **Main:** a pure `unitDetails(dag, events, spans, files, readings)` in `units.js` returns one entry per unit:
  - `stage` and `agent`, from the open unit and agent spans (FR1.1);
  - `startMs` (FR1.2);
  - `gateOpen`, from an open gate span on the unit's stage (FR1.3, A2);
  - `rework`, the backward `STAGE_JUMPED` events while the unit is open, each with from, to and time (FR3);
  - `stages` it ran, `artifacts` under `construction/<unit>/` and `reviews` naming the unit (FR4.1, A4);
  - `cost`, via `costOfWindow` from `rework.js` over the unit's windows, split evenly with parallel units and marked an estimate (A1).
- `buildDetail` adds `unitInfo` next to `units`. There is no new IPC channel.
- **Renderer:** `BoltDag` keeps its hand-built SVG (FR6.1) and gets these new props: `info`, `live` and `onOpenFile`.
  - Node classes: `unit-running` breathes, `unit-gate` gets the coral frame, and each state has a text label (FR1.4).
  - The clock ticks on one 1 s interval, and only while the intent is live and a unit is running (NFR2).
  - An edge gets `dag-edge-pulse` when its source is done and its target is running. In CSS, under `prefers-reduced-motion`, it lights up without moving (FR2).
  - Pan and zoom change the `viewBox`; Fit resets it. The minimap shows when the graph is larger than the view (FR5.1, FR5.2, A3).
  - Nodes get `tabIndex=0` and an `aria-label`. Arrow keys follow the edges (FR5.3, FR5.4).
  - The side panel is a sibling of the SVG and closes with its button or Escape. Its artifact links call `onOpenFile`, which is `showFile` in IntentDetail (FR4).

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

Not applicable here: there are no data-model, repository or API layer changes. The data stays in memory, read from the audit log and runtime graph the app already loads, and no IPC channel is added. Environment and build configuration are unchanged (NFR1).

## Steps

- [x] **Step 1 Structure:** set US-0306 to 🚧 In progress in its epic file, the epic's Status line and its `FEATURES.md` row. Add the US-0306 row to the Progress table in `docs/releases/0.3.39.md`. No new files beyond the test file.
- [x] **Step 2 Runner:** confirm vitest projects `main` and `renderer` in `vitest.config.mjs`. Record the commands in `unit-test-instructions.md`.
- [x] **Step 3 Business logic, Red:** (Red recorded 2026-12-03: `TypeError: unitDetails is not a function`, 1 file failed.) in `tests/main/units.test.js`, write failing tests for `unitDetails`:
  - stage and agent of a running unit (FR1.1), and `startMs` (FR1.2);
  - `gateOpen` (FR1.3);
  - backward jumps counted, forward jumps ignored, with from, to and time (FR3.1, FR3.2);
  - stages, artifacts and reviews per unit, and empty lists when there are none (FR4.1);
  - cost as an estimate split between parallel units (A1).
  Record the failing output.
- [x] **Step 4 Business logic, Green:** add `unitDetails` to `units.js` and `unitInfo` to `buildDetail` in `projectService.js`. Comments name `US-0306 FRx`.
- [x] **Step 5 Business logic, Refactor:** (`priceAttempt` exported from `rework.js` and reused, so the even split is not duplicated.) reuse `costOfWindow` and the span helpers; no duplicates. Keep the suite green.
- [x] **Step 6 Frontend, Red:** (Red recorded 2026-12-03: 13 of 13 tests failed, no `dag-node-*` elements yet.) in the new `tests/renderer/BoltDag.test.jsx`, write failing tests for:
  - node state classes and text labels for running, gate, done and pending (FR1.1, FR1.3, FR1.4);
  - the clock advancing with fake timers, and not ticking when nothing is live (FR1.2, NFR2);
  - the edge-pulse class (FR2.1);
  - the rework arrow count and its title (FR3);
  - the panel opening on click and on Enter, listing stages, artifacts, reviews and cost; an artifact click calling `onOpenFile`; closing with the button and with Escape (FR4);
  - zoom buttons and Fit changing the `viewBox`, and the minimap shown only on overflow (FR5.1, FR5.2);
  - `aria-label`, and arrow keys moving focus along edges (FR5.3, FR5.4).
  Record the failing output.
- [x] **Step 7 Frontend, Green:** (14 of 14 renderer tests pass; locale keys in `src/shared/locales/`.)
  - Extend `BoltDag.jsx` and pass `info`, `live` and `onOpenFile={showFile}` from `IntentDetail.jsx`.
  - Add the CSS in `theme.css`: breathing, coral gate frame, edge pulse, a `prefers-reduced-motion` block (FR2.2, NFR2), and LCARS panel and minimap styles.
  - Add the `intents.units.*` keys to `sv.json` and `en.json` (FR6.2).
- [x] **Step 8 Frontend, Refactor:** (Panel and minimap are `UnitPanel` and `Minimap`; ESLint and Prettier clean; `i18nKeys` green.) split the panel and minimap into small functions inside `BoltDag.jsx` if the file grows hard to read; mark shortcuts with `ponytail:`. Run ESLint and Prettier on the changed files, then `tests/main/i18nKeys.test.js`.
- [x] **Step 9 Documentation and traceability:** (US-0306 ✅ Done for v0.3.39, six criteria ticked, Progress row updated.) tick the met acceptance criteria in the epic. Set the story to ✅ Done and "for v0.3.39". Update the Progress row. Check every FR and NFR against the table below.

## Traceability

| Requirement | Steps |
|---|---|
| FR1.1 to FR1.4 | 3, 4, 6, 7 |
| FR2.1, FR2.2 | 6, 7 |
| FR3.1, FR3.2 | 3, 4, 6, 7 |
| FR4.1 to FR4.3 | 3, 4, 6, 7 |
| FR5.1 to FR5.4 | 6, 7 |
| FR6.1, FR6.2 | 7, 8 |
| NFR1 | 7 (no `package.json` change) |
| NFR2 | 6, 7 |
| NFR3 | 3, 6, 8, 9 |
