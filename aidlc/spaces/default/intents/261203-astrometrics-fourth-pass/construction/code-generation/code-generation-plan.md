# Code Generation Plan: US-0425 Astrometrics fourth pass

## Summary

- **Builds:** smooth, glowing lightning that drifts over time, still under reduced motion; hub start points spread around each hub; ring labels with no emoji or markdown and no overlap, kept inside the stage; zoom down to 50%.
- **Touches:** `src/renderer/pulse/scene.js`, `src/renderer/PulseView.jsx`, `src/renderer/theme.css` (FR8 already done), `tests/renderer/pulseScene.test.jsx`, `tests/renderer/PulseView.test.jsx`, feature docs.
- **Tests:** vitest renderer project, test first (Red, Green, Refactor) per behaviour; about 12 new scene tests and 3 new view tests.

Zero Units. Brownfield. No new dependency (NFR2). Layers that apply: business logic (`scene.js`) and frontend behaviour (`PulseView.jsx`). There is no data model, repository or API layer here.

## Steps

1. [x] Check the runner: `npx vitest run tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx` passes on the branch as it is (this includes FR8). (NFR3)
2. [x] **Business logic: sanitiser (FR5).**
   - Red: a test that `cloudWords` with words like `✅Done`, `📋`, `**bold**`, `^**x`, `a|b`, `#tag`, `` `code` ``, `👨‍💻dev` returns no word containing an emoji, a variation selector, a joiner or `* ^ \ | #` and backticks. Words left empty are dropped. Every text `drawWords` hands to `fillText` passes the same check.
   - Green: a `cleanWord()` in `cloudWords` that strips `\p{Extended_Pictographic}`, U+FE0F, U+200D and the markdown characters, trims, and drops empty words.
   - Refactor.
3. [x] **Business logic: zoom down to 50% (FR9).** Red: `clampZoom(0.4)` gives 0.5; `clampZoom(NaN)` gives 1; the view stays centred at 0.5. Green: `MIN_ZOOM = 0.5`, and the fallback in `clampZoom` is 1. Refactor.
4. [x] **Business logic: smooth path (FR1.1, FR1.2, NFR1).** Red: `boltPath` returns 24 to 32 points; the first and last points equal the anchors; the sideways offset is 0 at both ends; two calls 16 ms apart differ by less than a small bound (it drifts, it never jumps). Green: an fbm value-noise offset at right angles to the line, tapered by `sin(πt)`, with time continuous. Drop the `BOLT_SLOT` reseed. Refactor.
5. [x] **Business logic: glow (FR2, NFR1).** Red: on a recording context, `strokeBolt` draws three strokes (halo, mid, core) with `globalCompositeOperation = 'lighter'`, never sets `shadowBlur`, never uses an alpha above 0.8, and gives file kinds a stronger glow than other kinds. Green: layered strokes drawn with `quadraticCurveTo`. Refactor.
6. [x] **Business logic: reduced motion (FR3).** Red: when motion is off, two frames at different times give the same path and the same alpha. Green: freeze time and flicker when motion is off. Refactor.
7. [x] **Business logic: hub spread (FR4).** Red: bolts from one hub to several targets start at distinct points on the hub's edge, one radius from the centre. Green: start angle = the angle to the target plus a small spread by link index. Refactor.
8. [x] **Business logic: labels (FR6, FR7).** Red: no two placed word boxes overlap; a word that does not fit is left out; every box lies inside the stage; each label is drawn centred (`textAlign 'center'`, `textBaseline 'middle'`) on its anchor. Green: tighten `placeCloud` (padding in the overlap check, stage bounds) and the alignment in `drawWords`. Refactor.
9. [x] **Frontend behaviour: zoom pill (FR9).** Red: in `PulseView`, zoom-out steps below 100%, is disabled at 50%, and reset returns to 100%. The `-` key and the wheel reach 50%. Green: `disabled={view.zoom <= MIN_ZOOM}`, and import `MIN_ZOOM` from the scene. Refactor.
10. [x] Build and environment: no change. Run ESLint and Prettier on the touched files. Any new text goes through `t()` with sv and en keys (none is expected). (NFR3)
11. [x] Docs and traceability: write `code-summary.md` and `traceability.json`. Check the pale wedge and the red machine label and note what was found.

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
