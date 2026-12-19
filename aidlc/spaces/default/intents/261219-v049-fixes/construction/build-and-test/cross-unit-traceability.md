# Cross-Unit Traceability — 261219-v049-fixes

**Verdict: FAIL.** Every FR is traced to a unit's file, but NFR1–NFR5 are traced to none (they are checked directly in the Target Verification Matrix), and FR3.1–FR3.4 and FR4.1 are traced but not met in the running app.

| ID | Unit | File | Traced | Met |
|---|---|---|---|---|
| FR1.1, FR1.2 | U1 | src/shared/freeQualification.js | yes | yes |
| FR1.3, FR1.4 | U1 | src/shared/turnKind.js | yes | yes |
| FR1.5 | U1 | src/main/journalBackfill.js | yes | yes |
| FR1.6 | U1 | src/main/agentAdapters.js | yes | yes |
| FR1.7 | U1 | src/main/freeSessions.js | yes | yes |
| FR2.1 | U2 | src/renderer/IntentList.jsx | yes | yes |
| FR2.2, FR2.3 | U2 | src/renderer/FreeFlightView.jsx | yes | yes |
| FR3.1, FR3.2 | U3 | src/renderer/pulse/scene.js | yes | no |
| FR3.3, FR3.4 | U3 | src/renderer/PulseView.jsx | yes | no |
| FR3.5 | U3 | src/main/pulse.js | yes | yes |
| FR4.1 | U2, U3 | tests/visual/*.visual.spec.js | yes | no (Astrometrics part) |
| FR4.2 | U2 | playwright.visual.config.mjs | yes | yes |
| NFR1–NFR5 | — | — | no | see matrix |

Nothing was handed off between units.
