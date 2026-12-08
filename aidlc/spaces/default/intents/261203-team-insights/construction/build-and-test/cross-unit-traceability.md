# Cross-Unit Traceability: US-1307

Verdict: **pass** (`aidlc engine sensor-traceability --stage build-and-test`). Zero-Unit plan; all built in Code Generation.

| ID | Covered | Target file |
|---|---|---|
| FR1.1 | yes | `src/main/parsers/teamInsights.js` |
| FR1.2 | yes | `src/main/git.js` |
| FR1.3 | yes | `src/main/parsers/teamInsights.js` |
| FR2.1 | yes | `src/main/git.js` |
| FR2.2 | yes | `src/main/parsers/teamInsights.js` |
| FR3 | yes | `src/main/parsers/teamInsights.js` |
| FR4 | yes | `src/main/ipc.js` |
| FR5 | yes | `src/renderer/VelocityView.jsx` |
| NFR1 | yes | `tests/main/teamInsights.test.js` |

Uncovered: none. FR1 and FR2 are covered through their sub-requirements.
