# Cross-Unit Traceability: US-0084, US-0085, US-0086

| ID | Covered by | Status |
|---|---|---|
| FR1.1 | `updater.js`; `updater.test.js` (root cause in `code-summary.md`) | MET, to be confirmed on Ubuntu |
| FR1.2–FR1.4 | `updater.js`, `UpdateNotice.jsx`; `updater.test.js`, `UpdateNotice.test.jsx` | MET |
| FR1.5 | `UpdateNotice.jsx`, locales; `UpdateNotice.test.jsx`, `i18nKeys.test.js` | MET |
| NFR1.1 | `updater.js`; `updater.test.js` | MET |
| NFR1.2 | hand check on Ubuntu before the tag | OPEN (manual) |
| FR2.1 | `terminalControl.js`; `terminalControl.test.jsx` | MET |
| FR2.2, FR2.3 | `AgentDialog.jsx`, `TerminalContext.jsx`, `ProjectView.jsx`; `AgentDialogHandoff.test.jsx`, `TerminalContextHandoff.test.jsx` | MET |
| FR2.4 | `App.jsx`; `AppTerminalQueue.test.jsx` | MET |
| FR2.5 | `agentChannel.js`, `sessionHandoff.js`, `agentAdapters.js`, OpenCode plugin; their tests | MET, to be confirmed in OpenCode |
| NFR2.1 | `terminalControl.test.jsx`, `AgentDialogHandoff.test.jsx` | MET |
| FR3.1, FR3.2 | `freeSessions.test.js`, `SpeckitRules.test.jsx` (and `ArtifactReader.test.jsx`) | MET |
| NFR3.1 | 3 full runs in Code Generation, plus 1 combined run | MET |

Verdict: PASS, with two hand checks owed before the release.
