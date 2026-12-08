# Cross-Unit Traceability: US-0308

From `aidlc engine sensor-traceability --stage build-and-test`: **pass**, 12 of 12 IDs covered, none deferred. There is one unit (no Unit DAG).

| IDs | Built in (code-generation) |
|---|---|
| FR1.2, FR1.3, FR2, FR3, FR4, FR5 | `src/renderer/replay.js` (FR3 also `Waterfall.jsx` `findGaps` threshold) |
| FR1.1, FR6, FR7, NFR1 | `src/renderer/Replay.jsx` |
| FR8 | `src/shared/locales/sv.json`, `en.json`, `theme.css` |
| NFR2 | `tests/renderer/replayHelpers.test.jsx`, `Replay.test.jsx` |

The tests behind each ID are listed in `construction/code-generation/traceability.json`.
