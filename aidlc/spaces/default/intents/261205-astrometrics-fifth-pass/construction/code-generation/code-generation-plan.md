# Code Generation Plan — US-0426 Astrometrics, fifth pass

## Summary

- Builds: eased ring layout with cross-faded ring picture, holographic agent spheres, lightning from the centre, one agent identity for Claude Code and OpenCode, a draw loop that stops when settled
- Touches: `src/renderer/pulse/scene.js`, `src/renderer/PulseView.jsx`, `src/main/pulse.js` (and the adapter feeding it), `src/renderer/locales/{sv,en}.json` only if new text is needed
- Tests: about 30 new tests (vitest): about 6 for identity in `tests/main/pulse.test.js` and `agentAdaptersPulse.test.js`, about 18 for the pure helpers in `tests/renderer/pulseScene.test.jsx`, about 6 for the loop in `tests/renderer/PulseView.test.jsx`

Story: US-0426. Requirements: `inception/requirements-analysis/requirements.md`. Methodology: TDD (Red, Green, Refactor for each behaviour). Canvas 2D only, no new dependency (NFR1).

## Steps

- [x] Step 1: Runner check. Run the unit-scoped command from `unit-test-instructions.md` on the unchanged tree and record that it passes.
- [x] Step 2: Spike (FR4.1). Read the Claude Code and OpenCode child-agent payloads in `tests/fixtures/agent-events/`, the hook scripts and the OpenCode plugin. Record in `code-summary.md` which fields carry the agent's id, type and name for start, activity and end.

**Data boundary: agent identity (FR4)**
- [x] Step 3: Red. Tests in `tests/main/pulse.test.js` and `tests/main/agentAdaptersPulse.test.js` with a Claude Code fixture and an OpenCode fixture (child start, activity, end). They expect one agent record `{ id, name, harness }` per agent, the same name across its touches, and, with no name, `<type> · <first 4 of session id>` (or `<harness> · <4>` with no type). The prompt text is never used.
- [x] Step 4: Green. Normalise both shapes where activity enters `src/main/pulse.js` (or the adapter that feeds it). Add a `name` field to the agent record. Touches keep pointing to the agent id.
- [x] Step 5: Refactor while green.

**Pure scene logic (`scene.js`)**
- [x] Step 6: Red (FR1.1, FR1.3, FR1.4). Tests for an `easeLayout(display, target, now)` helper. Half-way through, angles lie between the start and the target. When the ease ends, they equal the target. Changing the target mid-ease starts from the shown angles with no step between two frames. An unchanged target means nothing moves. Under reduced motion, the target applies at once.
- [x] Step 7: Green. Keep a display layout (file angles and sector edges) that eases toward the target layout from `buildScene` over 600 ms with ease-out (`LAYOUT_EASE_MS`). Marks, names and bolts read the eased angles.
- [x] Step 8: Red (FR1.2). A test that, during an ease, `drawFrame` draws the old ring picture fading out and the new one fading in, with alphas adding up to 1 and only the new picture drawn afterwards.
- [x] Step 9: Green. Keep the previous ring texture until its cross-fade ends.
- [x] Step 10: Red (FR1.5). Tests that `placeCloud` keeps each existing word's place when an agent is added or removed.
- [x] Step 11: Green. Give each agent a stable slot by id. Place new words in free slots.
- [x] Step 12: Red (FR2.1–FR2.5). Tests that each agent draws a sphere. The sphere has the harness colour (a slate fallback for an unknown harness). It has a see-through core, rim rings and a glow (`shadowBlur > 0`). Its rim pulses over time when the agent is active and holds still under reduced motion. Its alpha rises when the agent becomes active and falls when it goes inactive. A name that fits in 2 lines is wrapped inside the sphere; a longer name goes on one line under it. Spheres do not overlap. The pulse stays at or below 3 cycles a second (NFR6).
- [x] Step 13: Green. Replace the words in `drawWords` with `drawSphere`, in holographic style from the LCARS palette. Drive the fade from `agent.active` plus the existing touch timing.
- [x] Step 14: Red (FR2.6). `hitTest` finds an agent by its sphere at several tilts, zoom levels and pan positions.
- [x] Step 15: Green. Make hitTest use the sphere's bounds.
- [x] Step 16: Red (FR3.1–FR3.5). Tests that every bolt and flash starts at the projected centre and ends at the file mark, under tilt, zoom, pan and mid-ease. Bolts have the read, write or delete colour. Caps and alpha (≤ 0.8) stay as today. Asteroids (non-file activity) stay softer than bolts.
- [x] Step 17: Green. Start `drawLinks` and `drawFlashes` at the centre and remove the agent-word start.
- [x] Step 18: Red (FR5.2). Tests for `isSettled(scene, display, now)`. It is true only when no ease, fade, pulse, flash or recent bolt is live.
- [x] Step 19: Green. Add `isSettled`.
- [x] Step 20: Refactor while green. Remove dead word-only code.

**View (`PulseView.jsx`)**
- [x] Step 21: Red (FR5.1, FR5.2, NFR2, NFR3). Tests in `tests/renderer/PulseView.test.jsx`. The loop requests no frame once settled. It starts again on a new snapshot, on hover or on a drag. It stays at or below 30 fps while moving. It draws nothing while hidden. Under reduced motion, a layout change draws one still frame. Ring hover, file click and drag still work.
- [x] Step 22: Green. Keep the display layout and the previous texture in refs. Stop the loop when `isSettled` is true and wake it on changes.
- [x] Step 23: Refactor while green.

**Finish**
- [x] Step 24: Run ESLint and Prettier on the changed files. Add `sv`/`en` keys for any new text through `t()` (NFR4).
- [x] Step 25: Write `code-summary.md` (what was built, the spike's findings, any `ponytail:` ceilings) and `traceability.json` (each FR and NFR mapped to its steps and tests).

**Glow pass (the person's change, 2026-12-05: "the lightning bolts are supposed to glow like bolts, and so do the spheres")**
Reference picture from the person (2026-12-05, kept at `construction/code-generation/glow-reference.png`): plasma-ball look. A glowing main-agent sphere sits at the centre; smooth S-curved tendrils run from its edge to glowing dots on the ring; each tendril has a wide soft halo, a thin white-hot core and faint sparks along it; blue for reads, orange/amber for writes, red for deletes; file names sit along the tendril near the ring.

- [x] Step 26: Red (FR3). Tests that a bolt is a glowing tendril, not a straight line: a smooth curve (quadratic or cubic Bézier with a sideways bend, seeded from the touch so it does not change shape between frames) from the edge of the centre sphere to the file mark, drawn in layers: a wide halo in the read, write or delete colour with `shadowBlur > 0`, then a thin near-white core on top; a glowing dot at the file mark on the ring; a few faint sparks along the curve. Any shimmer stays at or below 3 cycles a second (NFR6) and holds still under reduced motion. Asteroids stay softer than bolts.
- [x] Step 27: Green. Draw bolts and flashes in `drawLinks`/`drawFlashes` as seeded Bézier tendrils with halo, core, end dot and sparks. Canvas 2D only.
- [x] Step 27c: Red/Green (FR2, from the pictures; second picture kept at `construction/code-generation/glow-reference-2.png`). The agents' spheres sit as a cluster at the centre: one agent alone sits on the projected centre; with several, the main agent sits on top and the others around it, like the second picture. Each sphere has the plasma look (bright core, faint network lines inside, strong halo) and its name inside. The person's change: "when we have multiple spheres, they can overlap up to 70%". Tests replace "spheres do not overlap" with: two spheres overlap by at most 70% of the smaller one's diameter, and the cluster stays inside the inner ring. Where spheres overlap, their colours blend (additive, `globalCompositeOperation = 'lighter'`). Each sphere gets its own colour from the LCARS palette by its stable slot, so overlapping spheres stay apart; the main agent keeps the harness colour. Each agent's bolts start at the edge of its own sphere and keep the read, write or delete colour.
- [x] Step 27a: Red (FR3, the person's change: "the animation of the lightning should look like going from the centre to the outer ring; now it seems to flow from the outer ring to the centre"). Tests that a new bolt grows outward: shortly after its touch only the part nearest the centre is drawn, the drawn tip moves toward the file mark over time, and the full path reaches the mark at the end of the strike (about 250 ms); any travelling brightness also moves centre → mark, never inward. Under reduced motion the full bolt is drawn at once.
- [x] Step 27b: Green. Find what makes the current bolts read as flowing inward (dash offset or fade direction) and reverse it; draw the bolt path up to a growing tip from the centre.
- [x] Step 28: Red (FR2). Tests that a sphere glows visibly: a soft halo outside its rim (a radial gradient from the harness colour to transparent, reaching past the sphere's radius) plus `shadowBlur` clearly larger than today, stronger while the agent is active, fading with the sphere's alpha, still under reduced motion.
- [x] Step 29: Green. Add the outer halo and stronger glow in `drawSphere`.
- [x] Step 30: Refactor while green, then ESLint and Prettier on the changed files, and update `code-summary.md` and `traceability.json` for steps 26–29 (27a, 27b and 27c included).

## Traceability

| Requirement | Steps |
|---|---|
| FR1.1–FR1.4 | 6, 7, 8, 9 |
| FR1.5 | 10, 11 |
| FR2.1–FR2.6 | 12–15 |
| FR3.1–FR3.5 | 16, 17 |
| FR4.1–FR4.4 | 2–5 |
| FR5.1, FR5.2 | 18, 19, 21, 22 |
| NFR1–NFR6 | all; 12 (NFR6), 21 (NFR2, NFR3), 24 (NFR4), Build and Test (NFR5) |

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
