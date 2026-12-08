# Integration Test Instructions: US-0306

Three boundaries carry this story. All are covered in Node (`main`) and jsdom (`renderer`), not in a real browser or the built app.

| Boundary | What crosses it | Covered by |
|---|---|---|
| `unitDetails` → `buildDetail` | per unit: stage, agent, start time, gate, rework jumps, stages, artifacts, reviews, cost | `tests/main/units.test.js` |
| `buildDetail.unitInfo` → `BoltDag` | `info`, `live`; node state, label, clock, rework arrow, edge pulse | `tests/renderer/BoltDag.test.jsx` |
| `BoltDag` panel → `IntentDetail` reader | `onOpenFile(path)` opens the artifact in the existing reader | `tests/renderer/BoltDag.test.jsx` |

Run: `npx vitest run --project main tests/main/units.test.js` and `npx vitest run --project renderer tests/renderer/BoltDag.test.jsx`.

Manual check in the running app (not done in this stage): watch a live intent's running node breathe and its clock tick; pan, zoom, Fit and the minimap on a large graph; arrow keys between nodes.
