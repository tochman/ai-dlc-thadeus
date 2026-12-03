# Code Summary: US-0425 Astrometrics fourth pass

**Collaborator:** aidlc-developer-agent

Built test first, steps 1 to 11 of `code-generation-plan.md`. Not committed.

## Files changed

- `src/renderer/pulse/scene.js`: continuous fbm drift for bolts (FR1); `strokeBolt` with three additive strokes (halo, mid, near-white core) on `lighter`, no `shadowBlur`, alpha capped at 0.8 (FR2, NFR1); smooth `quadraticCurveTo` paths; still bolts under reduced motion (FR3); `hubStart` puts each link's start on the word's edge ellipse, links deduped per word and file and capped at `FLASH_CAP` (FR4, NFR1); `cleanWord` strips emoji, joiners and markdown, so `drawWords` only draws cleaned text (FR5); `placeCloud` keeps a 4 px gap and stays inside the visible stage (FR6); labels drawn centred on their anchor (FR7); `MIN_ZOOM` 0.5 (FR9).
- `tests/renderer/pulseScene.test.jsx`: the fourth-pass block (17 tests) and the slot test rewritten for continuous drift.
- `tests/renderer/PulseView.test.jsx`: zoom pill tests (FR9); the reduced-motion frame test now counts filled curves, since still bolts are curves.
- Kept as they were: the uncommitted FR8 changes in `src/renderer/PulseView.jsx`, `src/renderer/theme.css` and their tests.

No new dependency. No new user text, so no new `t()` keys.

## Results

- Scoped run (`npx vitest run tests/renderer/pulseScene.test.jsx tests/renderer/PulseView.test.jsx`): 2 files, 124 tests passed.
- ESLint and Prettier on the touched files: clean.

## Notes on test order

- The step 9 tests (zoom to 50%) were written after step 3's Green, not before their code.
- The step 6 test (FR3, still bolts) and the label-centred part of step 8 (FR7) passed at once: the behaviour was already there from step 4 and from the existing `drawWords` code.

## Step 11 findings

- **Red machine label: cause found, fix not in this story.** `writeAtomic` (`src/main/fileWrite.js`) writes a temp file `.<name>.<uuid>.tmp` beside the target and renames it. `.thadeus/usage/` is tracked, not git-ignored, so the pulse watcher (`watchProjectFiles` in `src/main/watcher.js`) reports the temp file as a write and then as a delete. A delete is drawn in coral, so the ring shows a red label starting with the machine name (`.macbookpro-….json.<uuid>.tmp`). Proposed EPIC-00 fix story: skip atomic-write temp files (`.*.tmp`) in the pulse watcher, where every caller routes through.
- **Pale wedge: cosmetic, no change.** It is `drawSweep`, the soft radar wedge from the centre (alpha 0.012 to 0.072, motion only), seen over the ring shadow. It is meant to be there.

## Shortcuts (`ponytail:` in code)

- The stage bounds are flat, so under tilt a word may poke out a little.
- Placement is redone every frame; cache it if profiling shows a cost.
