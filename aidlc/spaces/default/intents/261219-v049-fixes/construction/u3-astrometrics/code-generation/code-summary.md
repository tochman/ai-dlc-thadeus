# Code Summary: U3 u3-astrometrics (US-0100), after loop-back 1

## Files

- Source: `src/main/pulse.js`, `src/main/ipc.js` (wires `freeOf` and `listAll`), `src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js`, `src/renderer/theme.css`, `src/shared/locales/{en,sv}.json` (unused `kindShort` keys removed), `scripts/perf.mjs` (Free flight selectors after U2).
- Tests: `tests/main/pulse.test.js`, `tests/renderer/PulseView.test.jsx`, `tests/renderer/pulseScene.test.jsx`.
- Screenshot test: `tests/visual/astrometrics.visual.spec.js` with the baselines `astrometrics-arm-{window,full,1440,small,idle}.png`; the first attempt's `astrometrics-full.png` and `astrometrics-window.png` are deleted.

## Key decisions

- One layout in every state (the person: "consistent all the time"; reference `construction/build-and-test/reference/astrometrics-person-2026-12-19.png`). The tiles stay stacked in the left LCARS arm. The tiles-across-the-top layout (US-0063 FR10, #182) and the tags-only compact Tools (US-0423 FR7, #208) are removed; both were already in v0.4.5.
- The arm lies over the frame, between the elbow (286 px) and the lower curve, so it never sets the frame's height. In a short room (terminal open, low window) `fit()` puts Tools in two columns and scales the arm, never below 75 % (`ARM_MIN_SCALE`, the person's choice). Under that floor the arm's foot runs on past the lower curve. This runs on resize only.
- FR3.1: the stage ends above the open terminal, so the ring is never under it; only the ring's size follows the room. `fitRing`/`ringBox` keep the ring inside at every tilt; the drawn box is on the canvas as `data-ring-drawn`.
- FR3.2: labels are placed once per file set (memoized). A label that would overlap one already placed is skipped (SAT test, `quadsOverlap`). Long names are cut in the middle, keeping the end; folder marks show their last folder. Placed boxes are exposed as `data-labels`.
- FR3.3: Busiest is one line at 17 px within the arm's width, with the full name in the app's `Tooltip` (no `title=`).
- FR3.4: legend boxes are filled with the chart colours.
- Files counts the files inside folder marks (past 200 files the marks merge by folder), so it shows 285, not 14.

## Tests

- Main unit command: 33 pass.
- Renderer (`PulseView`, `pulseScene`, `noNativeTitle`): 251 pass.
- `npm run test:visual`: 4 pass (2 Astrometrics, 2 Free flight against unchanged baselines).
- ESLint and Prettier are clean on the touched files.
- Every fix failed red first.
- Not run here: the full suite and coverage.

## Deviations from the plan

1. The plan's "every layout (left arm, tiles on top, short)" became one layout, at the person's request mid-loop.
2. The drawn ring must fill 85 % of the stage's smaller side, not 90 %. The fit reserves room for every ±25° tilt; the room box itself must fill 90 %.
3. "Full screen" is 1920 × 1080 clamped to the screen height on this Mac, so the ring keeps its size there and grows only in width. Baselines are tied to this machine, like U2's.
4. The real app was checked first, on a copy of this project's journal plus a burst of about 290 files (gitignored `tests/.tmp/real/`). The fixture now writes a burst of 270 files (210 in one folder).
