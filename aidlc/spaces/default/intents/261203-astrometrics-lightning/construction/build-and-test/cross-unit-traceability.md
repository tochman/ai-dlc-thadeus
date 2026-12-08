# Cross-Unit Traceability: US-0424

From `aidlc engine sensor-traceability --stage build-and-test`: **pass**, 19 of 19 IDs covered, none deferred. One unit (no Unit DAG).

| IDs | Built in (code-generation) |
|---|---|
| FR1.1, FR3.1, FR3.2, FR8.2 | `src/renderer/PulseView.jsx` |
| FR1.2, FR2.1–FR2.3, FR4.1–FR4.3, FR5.1, FR5.2, FR6.1, FR7.1, FR8.1, NFR2, NFR3 | `src/renderer/pulse/scene.js` |
| NFR1 | `construction/code-generation/code-generation-plan.md` |

The tests behind each ID are listed in `construction/code-generation/traceability.json`.
