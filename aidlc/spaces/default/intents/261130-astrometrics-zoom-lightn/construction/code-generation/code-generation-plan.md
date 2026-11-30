# Code Generation Plan: Astrometrics zoom, stronger pulses, lightning and default tilt

## Summary
- Two stories on one canvas, built in order: US-0421 (zoom, pan, stronger pulse lines) on `feat/US-0421`, then US-0422 (lightning, default tilt) on `feat/US-0422`, each with its own squash-merged pull request.
- Test first: the pure geometry, caps and state logic go into `src/renderer/pulse/scene.js` with failing tests in `tests/renderer/pulseScene.test.jsx`; the zoom block and handlers are tested in `tests/renderer/PulseView.test.jsx`.
- The drawing itself (glow, dashes, bead, flash paths) is checked by eye in the built app, as the requirements say. No new dependency.

## Sources
- `inception/requirements-analysis/requirements.md` (FR1 to FR10, NFR1 to NFR5)
- `inception/refined-mockups/` (`mockups.md`, `interaction-spec.md`, `design-system-mapping.md`, `accessibility-checklist.md`)
- `src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js`, `src/renderer/theme.css`, `src/shared/locales/{sv,en}.json`

## Steps

### 0. Setup
- [x] 0.1 Set US-0421 and US-0422 to 🚧 in the feature docs (status marker, epic Status line, FEATURES.md row; not committed on `main`).
- [x] 0.2 Create `feat/US-0421` from the pushed `main`. Verify the runner: `npx vitest run --project renderer tests/renderer/pulseScene.test.jsx` passes before any change.

### US-0421: zoom, pan, stronger pulse lines
- [x] 1 Red: tests for `zoomAt(p, pan, zoom, zoom')` (the point under the pointer stays put), `clampZoom` (1 to 4), `clampPan` (ring centre stays inside the stage) and `screenToScene` (inverse of the zoom and pan transform). (FR1.1, FR1.4, FR1.5)
- [x] 2 Green: add the helpers to `scene.js`; `hitTest` goes through `screenToScene` so hover, click and drag start agree at every zoom, pan and tilt. Refactor with tests green. (FR1.5)
- [x] 3 Red: tests for `traceStyle(kind)`: colour token, dash pattern (read 10/6, write 18/6, delete 4/4), line width about 2.5, and `beadPosition(trace, now)` from word to file. (FR3.1 to FR3.3)
- [x] 4 Green: `drawTraces` uses `traceStyle`, adds `shadowBlur` glow and the bead; `drawFrame` applies zoom and pan to geometry only, so labels and the callout stay the same size on screen. Under reduced motion no bead. (FR2, FR3, FR10 part)
- [x] 5 Red: `PulseView` tests: the zoom block (`pulse-zoom-in`, `pulse-zoom-out`, `pulse-zoom-reset`, `pulse-zoom-level` with `aria-live`), disabled at the limits, readout "100 %" then "125 %", keys `+`, `-`, `0` on the focused canvas, hidden on an empty ring, no emojis. (FR1.2, FR1.3, FR4)
- [x] 6 Green: zoom and pan state in `PulseView.jsx`, wheel handler (`preventDefault`, ×1.1 around the pointer), empty-space drag pans when zoomed and tilts at zoom 1, ring drag tilts, pan re-clamped on resize; `Pill` buttons in `div.pulse-zoom`; `is-pannable` cursor class; CSS in `theme.css`; the `pulse.zoom.*` keys in `sv.json` and `en.json`. (FR1, NFR1)
- [x] 7 Check by eye in the app; targeted tests, ESLint and Prettier on the touched files; commit, pull request, diff check against `main`, squash-merge.

### US-0422: lightning and default tilt
- [x] 8 Create `feat/US-0422` from the updated `main`.
- [x] 9 Red: tests for `DEFAULT_TILT` (yaw −5, pitch +15), the initial tilt in `PulseView`, double-click resetting the tilt only (zoom and pan stay). Old tests that assumed a flat default tilt are updated on purpose. (FR8, NFR5)
- [x] 10 Green: initial tilt `DEFAULT_TILT`, `onDoubleClick` on the ring.
- [x] 11 Red: tests for `boltPath(seed, from, to)` (deterministic for one seed, 3 to 4 forks, ends at the file), `admitFlash(list, event, now)` (at most 8 new per 1 s window, at most 2 per file per second, extras dropped, list bounded and expired flashes pruned), `flashAlpha(flash, now)` (forks fade by 0.6 s, core by 1 s, soft flash by 0.4 s at half alpha, capped). (FR5, FR6, FR7, NFR3, NFR4)
- [x] 12 Green: the helpers in `scene.js`; `drawFrame` draws flashes in tilted space through `projectTilt`; new events in `PulseView` feed `admitFlash`; token or no-file activity makes a soft flash. Under reduced motion no flashes and a still frame. (FR5 to FR7, FR9, FR10)
- [x] 13 Check by eye; targeted tests, ESLint and Prettier; commit, pull request, diff check, squash-merge.

### Wrap-up
- [x] 14 `code-summary.md` and `traceability.json` in this folder; feature docs to ✅ and the Progress rows in `docs/releases/0.3.37.md` (by the app on `main`, as usual).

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

Layers that do not apply here: data model, repository and API (this is a renderer-only change). Business logic is the pure helpers in `scene.js`; frontend behaviour is `PulseView`.
