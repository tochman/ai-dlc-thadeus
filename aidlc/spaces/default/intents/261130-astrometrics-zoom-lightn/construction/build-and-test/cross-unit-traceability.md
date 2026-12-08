# Cross-Unit Traceability

## Sources
- `construction/code-generation/traceability.json`

| Requirement | Story | Covered by |
|---|---|---|
| FR1 to FR4, NFR1, NFR2 | US-0421 | `pulseScene.test.jsx` (zoom, pan, trace style, bead), `PulseView.test.jsx` (zoom block, keys) |
| FR5 to FR10, NFR3 to NFR5 | US-0422 | `pulseScene.test.jsx` (bolt path, flash caps, alpha, default tilt), `PulseView.test.jsx` (initial tilt, double-click reset) |

Both stories share one canvas; US-0422 was built on top of the merged US-0421.
