# Code summary: US-0306 Live unit graph

## Files changed

- `src/main/parsers/units.js`: new pure `unitDetails(dag, events, spans, files, readings)`. For each unit it gives stage, agent, start time, gate state, backward jumps, stages, artifacts, reviews and cost (FR1, FR3, FR4.1, A1).
- `src/main/rework.js`: `priceAttempt` is now exported, so the per-unit cost reuses the existing even split between parallel attempts.
- `src/main/projectService.js`: `buildDetail` adds `unitInfo`. There is no new IPC channel.
- `src/renderer/BoltDag.jsx`: the hand-built SVG now has:
  - state classes and labels (running, gate, done, pending, failed);
  - stage and agent text, and a live clock on one 1 s interval that runs only while the intent is live;
  - the edge pulse and the rework arrow with its count and title;
  - `UnitPanel` (stages, artifacts, reviews, cost; closes with its button or Escape);
  - pan, zoom and Fit through the viewBox, and a `Minimap` when the graph overflows;
  - focusable nodes with an aria-label; arrow keys move along the edges.
- `src/renderer/IntentDetail.jsx`: passes `info`, `live` and `onOpenFile={showFile}`.
- `src/renderer/theme.css`: the coral gate frame, the edge pulse (runs once), the rework arrow, the LCARS toolbar, panel and minimap, and a reduced-motion rule for the pulse.
- `src/shared/locales/sv.json`, `en.json`: `common.unitStatus.gate` and `.failed`, plus 15 `intents.units.*` keys.
- `tests/main/units.test.js`: 6 new `unitDetails` tests. `tests/renderer/BoltDag.test.jsx` is new, with 14 tests.
- Feature docs: US-0306 set to ✅ Done for v0.3.39 in the epic file and `FEATURES.md`, with its criteria ticked and its row in `docs/releases/0.3.39.md`.

## Test results (targeted only)

- `--project main` (`units`, `rework`, `i18nKeys`): 35 passed.
- `--project main` `featureDocsStatus`: 10 passed.
- `--project renderer` (`BoltDag`, `IntentDetail`): 36 passed. `BoltDag` on its own: 14 of 14.

## Lint

ESLint is clean and Prettier finds no problems in every changed file.

## Notes

- The plan gives the locale path as `src/renderer/i18n/`. The real files are in `src/shared/locales/`.
- `unitStatuses` never returns `failed`. The class and label for it exist (FR1.4), but no test covers that state.
- Reduced motion is checked against the CSS rule, because jsdom applies no stylesheet.
