# Code Generation Plan: US-0424, Astrometrics third pass

## Summary

- **Builds:** a true-perspective projection for the ring, which can be dragged flat; lightning bolts in place of every word-to-file line; the legend, the key and the "Last 15 minutes" bars moved into the LCARS elbow.
- **Touches:** `src/renderer/pulse/scene.js`, `src/renderer/PulseView.jsx`, the pulse CSS, and `sv.json`/`en.json` only if a new string is needed. `Lcars.jsx` stays as it is, because `DiagonalFrame` already takes an `arm`.
- **Tests:** `tests/renderer/pulseScene.test.jsx` and `tests/renderer/PulseView.test.jsx`, plus `tests/main/i18nKeys.test.js` if a key changes.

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

## Layers

This change has no data model, repository or API layer. The scene module, `scene.js`, holds the business logic, and the view, `PulseView.jsx`, holds the frontend behaviour. The structure and the build configuration do not change.

## Steps

- [x] **1. Runner.** Check that the renderer project runs and record the command: `npx vitest run --project renderer tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx`. (NFR1)

**Business logic (`scene.js`)**

- [x] **2. Red, projection.** Write tests for `projectTilt` and `unprojectTilt` as a perspective camera:
  - pitch 0 and yaw 0 give the point back unchanged, so the ring is a flat circle;
  - at pitch 20 the near edge is wider than the far edge;
  - unproject(project(p)) gives p back within 1e-6 for several tilts;
  - a depth `scale` is returned for text and marks.
  Run the command and record the failure. (US-0424 FR2.1, FR2.3, FR6.1)
- [x] **3. Green, projection.** Replace the shear with a rotation about pitch and yaw followed by a perspective divide (camera distance about 3 × the ring radius). The inverse intersects the pointer's ray with the ring plane. `TILT` is removed, along with every `ctx.scale(1, TILT)` and `* TILT`. (FR2.1, FR2.3)
- [x] **4. Red, hit-testing.** Write tests for `hitTest` and `isOnRing`: they find a file and a word at pitch 0, at pitch ±25 with yaw, at zoom 2, and with pan. `fitRing` no longer takes a HUD box, and pitch 0 fills `min(w, h)`. (FR6.1, FR1.2)
- [x] **5. Green, hit-testing and fit.** Make `hitTest` and `isOnRing` use the new inverse. Remove `HUD_GAP` and the `hud` argument from `fitRing`. (FR6.1, FR1.2)
- [x] **6. Red, bolts.** Write tests for:
  - `linkBolt(link, now, motion)`: same link and same 1/3 s slot give the same path; the next slot gives a new path, so a link changes shape at most 3 times a second; with motion off the path is the same at any `now`;
  - `boltStyle(kind)`: read, write and delete are thicker and brighter than token use and other activity; the core alpha is never above 0.8.
  (FR4.2, FR4.3, FR5.1, FR5.2, FR7.1, NFR3)
- [x] **7. Green, bolts.**
  - `linkBolt` reuses `boltPath`, with the seed `link key + Math.floor(now / 333)`, and adds a brightness waver from the same seed.
  - `drawLinks` replaces `drawTraces`: no dash, no bead, one bolt per link from the word to the file, drawn for the same minute, and drawn as a still bolt under reduced motion.
  - The trail curve in `drawAsteroids` is removed; the rock and its glow stay.
  - `drawFlashes` and `drawLinks` share one `strokeBolt` drawer.
  - `FLASH_CAP` still limits the flashes.
  (FR4.1 to FR4.3, FR5, FR7.1, NFR3)
- [x] **8. Refactor.** Place the scope, ring, marks, names, words, bolts and callout anchor through one projection. Text and marks scale by the depth `scale`. Remove the dead trace code and `TRACE_STYLES` dashes. Keep the suite green. (FR2.2)

**Frontend behaviour (`PulseView.jsx`)**

- [x] **9. Red, elbow and drag.** Write tests for:
  - `pulse-hud-tools` and `pulse-hud-activity` render inside `.lcars-df-arm`, not in `.pulse-stage`;
  - the compact view shows the short key;
  - dragging the ring down reaches pitch 0 and stops at ±25;
  - a double-click on the ring returns to the default tilt, and zoom and pan stay.
  (FR1.1, FR3.1, FR3.2)
- [x] **10. Green, elbow and drag.** Pass the legend, the bars and the key as `DiagonalFrame`'s `arm`. Remove the `hud` state and its measuring effect. Restyle `.pulse-hud` as LCARS arm blocks. The drag maps pixels to degrees inside `clampTilt` (it already reaches 0). (FR1.1, FR1.2, FR3)
- [x] **11. Refactor.** Tidy the CSS, removing the stage-overlay rules. Run ESLint and Prettier on the changed files. If a string was added, run `npx vitest run --project main tests/main/i18nKeys.test.js`. (FR8.1, FR8.2, NFR2)

**Documentation and traceability**

- [x] **12. Records.** Update the module header comments to name US-0424 and its FRs. Write `code-summary.md` and `traceability.json`. (NFR1)

## Not in this plan

No new dependency and no WebGL. No change to the snapshot or to how activity is attributed.
