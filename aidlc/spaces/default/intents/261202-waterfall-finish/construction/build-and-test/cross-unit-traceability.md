# Cross-Unit Traceability: US-0310

One unit. `aidlc engine sensor-traceability --stage build-and-test`: pass, nothing uncovered.

| ID | Built in |
|---|---|
| FR1, FR6.1 | `src/main/parsers/spans.js` |
| FR2, FR3, FR4, FR6, FR7, NFR1 | `src/renderer/Waterfall.jsx` |
| FR2.1, NFR2 | `src/renderer/theme.css` |
| FR5 | `src/renderer/Timeline.jsx` (with `IntentDetail.jsx`) |
| NFR3 | `tests/main/spans.test.js`, `tests/renderer/Waterfall.test.jsx`, `tests/renderer/Timeline.test.jsx` |
