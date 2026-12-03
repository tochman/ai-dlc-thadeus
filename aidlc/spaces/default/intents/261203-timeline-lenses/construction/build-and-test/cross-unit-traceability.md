# Cross-Unit Traceability: Timeline lenses (US-0307)

One unit. Output of `aidlc engine sensor-traceability --stage build-and-test`: `pass: true`, no uncovered IDs.

| ID | Status | Built in |
|---|---|---|
| FR1.1–FR1.5 | covered | `src/shared/eventGroups.js` |
| FR2.1–FR2.4 | covered | `src/renderer/Timeline.jsx` |
| FR3.1, FR3.2 | covered | `src/renderer/Timeline.jsx` |
| FR3.3 | covered | `src/main/settings.js` |
| FR4.1 | covered | `src/shared/locales/en.json` |
| FR4.2 | covered | `src/renderer/Timeline.jsx` |
| NFR1 | covered | `tests/main/eventGroups.test.js` |
| NFR2 | covered | `src/renderer/Timeline.jsx` |
| NFR3 | covered | `tests/renderer/Timeline.test.jsx` |

Fix made here: the Code Generation `traceability.json` rows named several files and notes in one `target`; each now names one file, with the old text kept in `note`.
