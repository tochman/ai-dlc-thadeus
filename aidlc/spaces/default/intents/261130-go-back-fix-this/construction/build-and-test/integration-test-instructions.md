# Integration Test Instructions: US-0511 and US-0512

**Collaborator:** aidlc-quality-agent

The joins these stories add, and the test that covers each:

| Join | Covered by |
|---|---|
| Audit reader → findings: a NOT-READY finding carries its unit | `tests/main/teamActivity.test.js` |
| Pipeline / StoryComments / Timeline → agent tab: the line is typed without Enter | `GoBackDialog.test.jsx`, `StoryComments.test.jsx`, `Timeline.test.jsx` (mocked terminal) |
| Audit events → Pipeline: a STAGE_JUMPED within 10 minutes shows its invalidated artifacts | `GoBackDialog.test.jsx` (FR6) |
| Agent state → buttons: busy or missing agent disables them with the reason | `useAgentAvailability.test.jsx` |

By hand, in the built app: on an intent in flight, use Go back here on a done stage, type an instruction, confirm, press Enter in the agent tab, and check the notice that follows. On a NOT-READY finding and on a logged error, press Fix this and check the typed line.
