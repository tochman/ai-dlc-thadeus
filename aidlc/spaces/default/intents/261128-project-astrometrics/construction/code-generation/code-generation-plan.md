# Code Generation Plan — US-0420

## Summary

- Builds: project-level Astrometrics with session context and harness attribution
- Touches: project navigation, agent-session context, Pulse event/model/view, Swedish and English text
- Tests: focused main-process and renderer regression tests

## Scope and approach

Keep the existing project-scoped, in-memory Pulse source and its 15-minute activity window. Move its entry point from the intent arm to the project arm. When an agent session is opened, let the person associate it with an intent; no selection means it is a free session. Bind that choice to the session and its events, rather than inferring ownership from a changing project-wide active-intent cursor. Sessions without an explicit association, including imported activity without one, remain visible as free sessions. Expose project-wide activity grouped by intent/free session, with intent focus. Preserve each event's harness as it flows from agent sessions into Pulse snapshots, then show harness names and LCARS tags in agent segments, action callouts/readouts, and a legend. Keep activity with missing harness attribution visible as “Unknown”. Do not add transcript backfill, alter the window, or add a runtime dependency.

The current event path identifies a session's harness, but drops it before Pulse; it also has no intent/free-session association. Add an explicit session-start association and preserve it with the session's harness through every activity event and Pulse snapshot. A null association means free session. Do not infer intent ownership from a project-wide cursor or infer a harness from an intent's current setting.

## Numbered implementation steps

- [ ] 1. **Confirm runner readiness.** Verify the existing Vitest configuration and the exact focused command in `unit-test-instructions.md` before the first test-first cycle. No runner or package configuration change is planned.
- [ ] 2. **Session association — Red.** Add failing tests for the intent choice made when opening an agent session, null/default free-session context, validating the chosen intent at the main-process boundary, and preserving context through session activity events. A selected context stays bound to that session even when project selection or another session changes.
- [ ] 3. **Session association — Green.** Pass an explicit intent association from the project UI through `TerminalPanel`/`pty:spawn` to `agentIpc` and `agentEvents`; classify a session with no association as free. Keep imported sessions without an explicit association visible as free. Do not infer ownership from a global cursor.
- [ ] 4. **Session association — Refactor.** Keep the session context shape narrow and validated; rerun the focused session/event tests green.
- [ ] 5. **Pulse event/model — Red.** Add failing tests for preserving harness plus intent/free-session context through Pulse touches and snapshots, retaining distinct harnesses within a context, and preserving unknown harness attribution without dropping activity.
- [ ] 6. **Pulse event/model — Green and refactor.** Preserve harness and context metadata through `src/main/agentEvents.js` and `src/main/pulse.js` without changing the existing project-local window, privacy boundaries, or file aggregation; rerun focused main-process tests green.
- [ ] 7. **Project navigation and view — Red.** Add failing renderer tests for opening Astrometrics from the project arm, no longer offering it inside an intent, project-wide activity grouped/focused by intent or free session, per-segment harness identity in the view and action callouts/readouts, the visible harness legend, and the Unknown fallback.
- [ ] 8. **Project navigation and view — Green and refactor.** Update `src/renderer/App.jsx` and `src/renderer/IntentDetail.jsx` to move the entry point. Update `src/renderer/PulseView.jsx` and, if needed, `src/renderer/pulse/scene.js` to present grouped/focused project activity and harness attribution while preserving the existing Pulse frame, controls, and interactions.
- [x] 9. **Localization, styling, and traceability.** Add matching `t()` keys and Swedish/English translations in `src/shared/locales/en.json` and `src/shared/locales/sv.json`; add only the LCARS styles needed in `src/renderer/theme.css`. Update story/requirement comments on changed modules and the final traceability artifact. No runtime dependency or unrelated documentation/configuration change.

## Story-to-code traceability

| Plan step | Story coverage |
|---|---|
| 1 | US-0420 test command and existing test-runner baseline |
| 2–4 | US-0420 FR2: explicit session association, free-session default, and stable context |
| 5–6 | US-0420 FR3–FR4: per-event harness attribution and unknown activity |
| 7–8 | US-0420 FR1–FR4: project-arm entry, removal from intent view, grouped/focused activity, harness labels and callouts |
| 9 | US-0420 NFR1–NFR2: Swedish/English `t()` strings, LCARS consistency, no new dependency |

## Test scope

No database or persistent repository layer is involved. The applicable testable layers are the main-process event/model boundary and renderer behavior. There is no separate API endpoint change planned: the existing project-scoped Pulse bridge carries the enriched snapshot. The standard strategy calls for focused unit coverage plus boundary/integration coverage; the applicable release/global coverage floor remains 80% and is checked by Build and Test on the full suite.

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
