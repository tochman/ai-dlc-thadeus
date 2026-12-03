# Requirements: US-0425 Astrometrics fourth pass (v0.3.41)

## Intent analysis

Astrometrics should look calm and polished. The lightning between hubs and files looks jagged and jumpy, ring labels collide and sometimes show emojis and markdown, all lightning starts from the same spot on a hub, the zoom pills cover the Activity focus dropdown, and you cannot zoom out below 100%. This pass fixes all of that inside the existing Canvas 2D scene, with no new dependency, test first.

Sources: the person's requests on 2026-12-03 ("rework the lightning smoothness and glow", the react-bits Lightning reference, "work on the alignment of elements", "NEVER EVER display emojis in the ring", the zoom-overlap screenshot, "we should be able to go below 100%").

## Functional requirements

- **FR1 Smooth lightning.** Each bolt is a smooth curve, not a zigzag.
  - FR1.1 The path is sampled at 24 to 32 points, offset sideways by noise and drawn with curves; the offset is zero at both ends, so a bolt always starts and ends exactly on its anchors.
  - FR1.2 The shape drifts continuously over time; it never jumps to a new random shape between frames.
- **FR2 Glowing lightning.** Each bolt is drawn as layered additive light: a wide faint halo, a mid glow and a near-white core, in the kind colour of the link. File actions stay stronger than other links. No stroke is drawn with an alpha above 0.8.
- **FR3 Reduced motion.** When the person prefers reduced motion, bolts are drawn as a still glow (no drift, no flicker).
- **FR4 Spread hub start points.** Bolts leaving one hub start from points spread around the hub's edge, not all from one point.
- **FR5 No emoji or markdown in the ring.** No text drawn in the scene ever contains an emoji (pictographs, variation selectors, joiners) or a markdown fragment (`*`, `^`, `\`, `|`, `#`, backticks). Words left empty after stripping are dropped. A test proves it.
- **FR6 No overlapping labels.** Ring word labels never overlap each other; a word that cannot be placed without overlap is left out.
- **FR7 Aligned elements.** Labels sit centred on their anchor and stay inside the stage.
- **FR8 Zoom controls clear of the focus dropdown.** The zoom pills stack under the Activity focus dropdown and never cover it. (Built test-first, not yet committed.)
- **FR9 Zoom out below 100%.** The zoom can go below 100%, down to 50%. The zoom-out pill, the wheel and the `-` key reach it; the zoom-out pill is disabled at 50%; reset still returns to 100%; the scene stays centred when zoomed out.

## Non-functional requirements

- **NFR1 Frame cost.** The new lightning keeps the scene smooth: at most `FLASH_CAP` (8) bolts, no `shadowBlur`, no new per-frame allocations beyond the sampled points.
- **NFR2 No new dependency.** The react-bits idea is ported by hand into `scene.js`.
- **NFR3 Quality.** TDD, line coverage at or above 80%, ESLint and Prettier clean; new text goes through `t()` with sv and en keys.

## Constraints

LCARS look; existing hit-testing unchanged; Canvas 2D only (no WebGL).

## Assumptions

- The minimum zoom is 50% (the person asked for "below 100%" without a number). It is one constant (`MIN_ZOOM`) and easy to change.
- "Alignment of elements" means the label placement and overlap seen in the screenshot (FR6, FR7).

## Out of scope

WebGL or shader rendering; new Astrometrics views; the pale wedge and red machine-name label seen at the top left (to be checked during Code Generation and raised as a fix story if real).

## Open questions

None.
