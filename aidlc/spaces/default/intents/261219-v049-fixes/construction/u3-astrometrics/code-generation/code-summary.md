# Code Summary: U3 u3-astrometrics (US-0100)

## Files

- Source: `src/main/pulse.js`, `src/renderer/PulseView.jsx`, `src/renderer/pulse/scene.js`; outside the plan: `src/main/ipc.js` (wires `freeOf` and `listAll`), `src/renderer/theme.css` (Busiest one-line rule, compact tools row).
- Tests: `tests/main/pulse.test.js`, `tests/renderer/PulseView.test.jsx`, `tests/renderer/pulseScene.test.jsx`.
- New: `tests/visual/astrometrics.visual.spec.js`, baselines `tests/visual/__screenshots__/astrometrics-full.png` and `astrometrics-window.png`.

## Key decisions

- FR3.5: `freeTouches()` turns index entries into touches with Free flight's turn classification; the hub's `listAll()` reads the index at most every 30 s (`FREE_TTL_MS`); a free turn is added once and a file the live agent already touched is not added again. `pulse:list` calls `listAll`.
- FR3.1: `fitRing` keeps the ring inside the stage at the widest tilt (±25°); `ringBox()` is exposed on the canvas as `data-ring-box`, which the screenshot test checks against the stage, the open terminal and a minimum of 80% of the smaller side.
- FR3.2: `cleanWord` also strips flags, skin tones, keycaps, `~~` and markdown links (keeps the link text); file names never below 12 px (`LABEL_MIN_PX`), each with at least 96 px of room (`LABEL_BAND`), capped at 0.3·ri. Names on agent spheres keep their small size (only emoji stripping applies).
- FR3.3: Busiest shows "developer · Claude Code" on one line, full name on hover.
- FR3.4: each legend box is filled with its chart colour (`LEGEND_TOKENS`).

## Tests

Main unit command 33 pass (30 before); renderer unit command 240 pass (233 before); neighbouring main tests (`ipc`, `pulseObserver`, `agentAdaptersPulse`) 211 pass; `npm run test:visual` 4 pass (2 Astrometrics, U2's 2 Free flight against unchanged baselines). ESLint, Prettier and `i18nKeys` clean; no text keys added. Every Red failed first (missing `listAll`, missing `ringBox`, Busiest with id fragment, cut labels, empty legend fill, missing snapshots). Not run here: full suite and coverage (Build and Test).

## Deviations from the plan

1. `ipc.js` and `theme.css` changed (see Files).
2. The stage now stops above the open terminal instead of running under it; the old "step 16" test was rewritten. With the terminal open the frame usually switches to its short layout, so the ring is smaller but never covered; the tools tile then shows tags only, names on hover.
3. Two bugs found by the screenshot run, fixed test-first: under reduced motion the wake effect returned a boolean as cleanup and the view crashed once touches arrived; after the switch to the short layout the stage was not refitted (now a `useLayoutEffect` on `short`).
4. `createPulseStore.add` keeps touches in time order and an older touch no longer ages a file's mark, since free touches can be older than live ones.
5. Screenshot sizes 1440×900 (window) and 1920×1080 (full screen, clamped to inner height 997 on this Mac): baselines are tied to this machine, like U2's.
6. With `maxDiffPixelRatio` 0.01 a plain `--update-snapshots` kept old baselines after a label change; they were rewritten with `--update-snapshots=all`. A label-only regression under 1% passes the compare; a cut-off or shrunken ring still fails through the ring-box check.
