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

## Change 2: LCARS frame alignment (after Build and Test)

- BACK was 32 px tall and 5 px below the bar's top; it is now the bar's 42 px (`--bar-large`), like every other piece of the header row.
- Below 1400 px the subtitle box and the long bar both disappeared. Now only the subtitle box goes, and only when the frame is under 1160 px; the long bar stays.
- The arm's strip ended 11 px above the lower elbow, with a gap between. The arm now runs down to one gap (`--gap`) above the elbow. Its 10 px cap stays, and the band's colour fills the rest, so the column meets the elbow as it meets the upper band. A scaled arm is made taller by as much.
- Busiest showed "Other · Unknown": the file watcher's changes counted as an agent. They no longer count. A long Busiest now shortens inside its tile.
- Ring names stop at 0.4·ri, clear of the spheres. Two folders with the same name get their parent folder (`s…/renderer/`, `t…/renderer/`).
- Left as they were in change 2, then decided by the person in change 3: the shared frame, the 75 % floor, the shortened names and the spheres. The missing top-left bracket stays (the person's US-0426 choice).

## Change 3: the person's choices after change 2

- Short rooms: the 75 % floor is gone. The arm scales until its column fits one gap above the lower elbow (0.43 at 1280 × 720, 0.57 with the terminal open), so the elbow stays whole and no light bar shows between tiles.
- Shared frame, every view: the lower elbow's leg is now the bottom bar's 20 px (it was 16). The inner hairline no longer stops two thirds down with a square dot. It runs on round the elbow's inner bend at 12 px and along the bottom bar, 12 px above it, as the upper hairline runs along the top bar.
- Ring names: whole names only. A name that does not fit whole is left out, and its mark stays on the ring. Two folders with the same name get their whole parent. A name is also left out when it would run into an agent sphere. `LABEL_BAND` is gone.
- Spheres unchanged (the person's choice).
- Step 28:
  - **Arm floor:** the arm scale has a floor of 60% (the person's choice). At 1280 × 720 the column now covers part of the lower elbow.
  - **Status box:** the live/idle box shows at every width. Under 1000 px the long bar and the dot cluster go instead, and the title stays whole.
  - **Strip:** there is one 10 px strip under the tiles; the last tile grows to fill the rest.
  - **Tools:** in two columns every name is whole, with a space after each tag. The arm also scales until the columns fit its width.
  - **Busiest:** it is cut only when its text is wider than its tile. In the window it needs about 156 px against 128 px, so it is still cut there.

## Tests

- Main unit command: 33 pass; `i18nKeys` 4 pass.
- Renderer (`PulseView`, `pulseScene`, `noNativeTitle`): 257 pass (change 3).
- `npm run test:visual`: 4 pass (step 28 adds a 1180 × 800 state, checked, not shot). Rewritten baselines: the five `astrometrics-arm-*` and `free-flight-detail` (the shared frame).
- ESLint and Prettier are clean on the touched files.
- Every fix failed red first.
- Not run here: the full suite and coverage.

## Deviations from the plan

1. The plan's "every layout (left arm, tiles on top, short)" became one layout, at the person's request mid-loop.
2. The drawn ring must fill 85 % of the stage's smaller side, not 90 %. The fit reserves room for every ±25° tilt; the room box itself must fill 90 %.
3. "Full screen" is 1920 × 1080 clamped to the screen height on this Mac, so the ring keeps its size there and grows only in width. Baselines are tied to this machine, like U2's.
4. The real app was checked first, on a copy of this project's journal plus a burst of about 290 files (gitignored `tests/.tmp/real/`). The fixture now writes a burst of 270 files (210 in one folder).
