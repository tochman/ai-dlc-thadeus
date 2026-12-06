# Code Generation Plan — US-0427 Astrometrics, sixth pass

## Summary

- Builds: per-scene touch lookups and a once-per-frame `busy`/`liveLinks`, batched sphere strokes without the body blur, a render loop that is not restarted by hover/drag/tilt/zoom, cached name fitting and ring projection, a touch count cap, names curved on the sphere's equator in the ring's tilt, and a two-layer counter-moving network with wandering nodes
- Touches: `src/renderer/pulse/scene.js`, `src/renderer/PulseView.jsx`, `src/main/pulse.js`, `scripts/perf.mjs` (+ `scripts/perf-lib.mjs` if needed), `docs/perf/baseline.md` only if the new figures are written as baseline; locales only if new text appears
- Tests: about 25 new tests (vitest): ~3 in `tests/main/pulse.test.js`, ~17 in `tests/renderer/pulseScene.test.jsx`, ~5 in `tests/renderer/PulseView.test.jsx`

Story: US-0427. Requirements: `inception/requirements-analysis/requirements.md`. Methodology: TDD (Red, Green, Refactor per behaviour). Canvas 2D only, no new dependency.

**Code check of the story's causes (confirmed, with one correction):** (1) `fileStrike` loops all bundles per file (files × bundles); `liveLinks` scans and sorts all bundles up to 4 times a frame; `busy` runs twice (`drawFrame`, `isSettled`). (2) ~210 strokes a sphere (the code comment says 130), 4 gradients, 2 blurs, none batched. (3) Every pointer change restarts the effect (`[scene, themes, tip, geo, tilt, view]`) and draws an immediate frame outside the 33 ms cap. (4) `fitSphere` re-measures every sphere each frame. (5) A tilted ring is 192 clipped stamps a frame, 384 during a cross-fade. **Correction:** `scripts/perf.mjs` has no Astrometrics scenario with active agents, so FR3.1 needs one added (Step 2).

## Steps

- [x] Step 1: Runner check. Run the unit-scoped commands from `unit-test-instructions.md` on the unchanged tree and record that they pass.
- [x] Step 2: Perf scenario (FR3.1). Add to `scripts/perf.mjs` an Astrometrics scenario: open `arm-pulse` with a fed stream of agent touches (several active agents, long touch history) and measure renderer frame time (rAF interval over ~10 s) and renderer CPU. Run `npm run perf` on the unchanged scene code and record the before figures in `code-summary.md`.

**Data: touch cap (`src/main/pulse.js`)**
- [x] Step 3: Red (FR3.7). Test that `snapshot` keeps at most `TOUCH_LIMIT` touches (the newest), on top of `HISTORY_MS`.
- [x] Step 4: Green. Add `TOUCH_LIMIT` and cap in `snapshot` (and trim in `add`).

**Speed (`scene.js`)**
- [x] Step 5: Red (FR3.2). Tests with a 200-session, long-history fixture (built in the test): `buildScene` returns per-file latest-strike and per-(agent,file) latest-touch maps; `fileStrike`/`strikeClock` give the same answers as today from them; `drawFrame` calls `liveLinks` once and `busy` once per frame (spied via an exported frame-state helper).
- [x] Step 6: Green. Build the lookups in `buildScene`; compute a frame state (`live`, `busy`) once in `drawFrame` and pass it on; `isSettled` reads the same state. Replace `Math.max(...map)` with a loop.
- [x] Step 7: Red (FR3.5). Test that `fitSphere` measures a name once for an unchanged name and radius (measure spy), and again when either changes.
- [x] Step 8: Green. Cache fitted names by `name|r|font`.
- [x] Step 9: Red (FR3.3). Test that one active sphere issues at most a handful of `stroke` calls (net, rays, edge batched) and no body `shadowBlur`, and keeps its halo, fresnel and rim (alpha and colour checks as in US-0426 tests).
- [x] Step 10: Green. Batch the net into a few depth-banded paths, the rays into one path, the edge into a few noise-banded paths; replace the body blur with the existing halo gradient.
- [x] Step 11: Red (FR3.6). Test that a tilted, still ring builds its projection once across frames (stamp/transform count on the second frame is zero, or a cached canvas is drawn), and rebuilds on a new tilt, zoom, size or ring texture.
- [x] Step 12: Green. Cache the tilted ring in an offscreen canvas keyed by yaw, pitch, ri, ro, zoom, texture key and ring colours.
- [x] Step 13: Refactor while green.

**Loop (`PulseView.jsx`)**
- [x] Step 14: Red (FR3.4). Tests: hover, drag-tilt, pan and zoom do not tear down and restart the loop (the rAF is not cancelled) and no frame is drawn sooner than 33 ms after the last; a pointer change on a settled view wakes the loop on the next tick.
- [x] Step 15: Green. Keep `tip`, `tilt`, `view`, `geo` in refs read by one long-lived loop; changes only mark it dirty/wake it.

**Names on the sphere (`scene.js`)**
- [x] Step 16: Red (FR1.1–FR1.4). Tests for a `sphereLabel(s, tilt)` helper: glyphs are placed along the projected equator ellipse (vertical squash grows with pitch, the baseline turns with yaw); a long name wraps onto one or two latitudes above and below; the glyph size never goes below the minimum; text always runs left to right on screen (never mirrored); a mid-ease tilt gives positions between the two ends.
- [x] Step 17: Green. `drawSphere` takes the tilt and draws the name glyph by glyph with `sphereLabel` (one font set, measured widths from the cache), keeping the existing glow colour.

**Two-layer network (`scene.js`)**
- [x] Step 18: Red (FR2.1–FR2.4). Tests: the wireframe and the free dots turn in opposite directions about different axes; two spheres with different names have different phases/axes at the same time; each wireframe node stays within a small angle of its start and on the unit sphere, and its edges keep joining the same nodes; under reduced motion nothing moves between two frames (names included).
- [x] Step 19: Green. Per-seed axes and phase; a separate free-dot scatter in `netShape`; a slow noise wander per node; draw the free dots in the batched dot path.
- [x] Step 20: Refactor while green; update the `drawSphere` comment counts.

**Finish**
- [x] Step 21: Run `npm run perf` again; write the before/after table in `code-summary.md` (after lower, no other figure worse) (FR3.1).
- [x] Step 22: Full suite `npx vitest run tests/ --coverage`, `npx eslint .`, `npx prettier --check .`; write `code-summary.md` and `traceability.json` (FR4.1, FR4.2, NFR1–NFR3).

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
