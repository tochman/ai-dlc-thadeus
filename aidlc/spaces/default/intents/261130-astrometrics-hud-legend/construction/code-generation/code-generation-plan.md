# Code Generation plan: Astrometrics HUD legend (US-0423)

## Summary
- Builds: two HUD panels in the stage's bottom corners (tools, activity) replacing the foot bar and the harness legend row.
- Touches: `src/renderer/PulseView.jsx`, `src/renderer/theme.css`, `src/shared/locales/{en,sv}.json`, `tests/renderer/PulseView.test.jsx`.
- Tests: renderer vitest, updated and new cases in `PulseView.test.jsx`.

## Sources
- `inception/requirements-analysis/requirements.md` (FR1–FR7, NFR1–NFR4)
- `inception/refined-mockups/mockups.md` (M1, M2), `interaction-spec.md`, `design-system-mapping.md`, `accessibility-checklist.md`

## Steps
1. [x] Structure: no new files; work in the existing view, stylesheet and locales (NFR3).
2. [x] Runner: vitest renderer project exists; unit-scoped command `npx vitest run --project renderer tests/renderer/PulseView.test.jsx`.
3. [x] Data model, repository, business logic, API layers: not touched by this story (visual change only); no tests there.
4. [x] Frontend - Red: in `PulseView.test.jsx`, write failing tests and record the failing output:
   - `pulse-hud-tools` is a `ul` labelled `pulse.harnessLegend`, an `li` per harness plus Unknown, with title `pulse.tools`; `pulse-harness-legend` is gone (FR1, NFR1).
   - `pulse-hud-activity` inside `.pulse-stage` holds the window title, the bars and an aria-hidden key; it shows only with touches; `pulse-foot` is gone (FR2, FR4).
   - Both panels sit inside `.pulse-stage` (FR5).
   - Stage under 640 px wide adds `pulse-hud--compact`; names stay in the accessible text and `title`, key uses `pulse.kindShort.*` (FR7).
   - The stage fit subtracts nothing for a row under the stage (FR4, FR6).
5. [x] Frontend - Green: replace the foot bar and legend row with `.pulse-hud--tools` and `.pulse-hud--activity`; compact flag from the existing ResizeObserver width; add `pulse.tools` and `pulse.kindShort.*` to en and sv; CSS per the design mapping, remove `.pulse-foot*`, `.pulse-harness-legend` and the pill fills (FR1–FR7, NFR1, NFR4).
6. [x] Frontend - Refactor: tidy with the suite green; FR6 ring inset: pass the taller panel's height plus 12 px as a bottom inset to the geometry (`ponytail:` note if approximated).
7. [x] Build config: none.
8. [x] Docs and traceability: `code-summary.md`, `traceability.json`; US-0423 status in the feature docs.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "tdd",
  "source": "team",
  "ordering": "For each behaviour, write a failing test first, then the code that makes it pass, then refactor with the suite green.",
  "scope": "visual-express",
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
  "input_sha256": "sha256:bf67781c5d9a2d62eafa313b11753532c1c908603ae144c766ca5e11e2de8029",
  "contract_sha256": "sha256:273bd40f2c77c86af32e7d39b98a93c2a4a7aa8eb1cfd51862dbaaedbe03c825"
}
```
