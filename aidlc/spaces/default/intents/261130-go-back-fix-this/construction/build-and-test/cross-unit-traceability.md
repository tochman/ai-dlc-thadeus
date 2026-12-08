# Cross-Unit Traceability: US-0511 and US-0512

**Collaborator:** aidlc-quality-agent

Single unit (ultra-express, no Unit DAG). `aidlc engine sensor-traceability` passes with nothing uncovered. Every requirement maps to code and a test:

| Req | Code | Test |
|---|---|---|
| FR0.1, NFR3 | `src/shared/quoted.js` | `quoted.test.js`; GoBackDialog "keeps quotes and line breaks safe" |
| FR1 | epic-05 stories | `featureDocsStatus.test.js` |
| FR2, FR4 | `Pipeline.jsx` Go back here | GoBackDialog "Pipeline: offers it …", "is not offered on a skipped stage …" |
| FR3, FR3.1, FR3.2, FR5 | `GoBackDialog.jsx` | GoBackDialog `goBackLine`, `laterFiles`, dialog tests |
| FR6 | `jumpNotice` | GoBackDialog `jumpNotice` tests and "shows the invalidated artifacts …" |
| FR7, FR7.1, FR11 | `src/shared/fixRequest.js` | `fixRequest.test.js` `reviewPath`, fix lines |
| FR8 | `Timeline.jsx`, `errorLine` | `Timeline.test.jsx`; `fixRequest.test.js` `errorLine` |
| FR9, NFR2 | `StoryComments.jsx` | `StoryComments.test.jsx` |
| FR10 | `useAgentAvailability.js` | `useAgentAvailability.test.jsx`; Pipeline "cannot be used while the agent works" |
| NFR1 | `en.json`, `sv.json` | `i18nKeys.test.js` |
| NFR4 | coverage floor | full suite with coverage |
