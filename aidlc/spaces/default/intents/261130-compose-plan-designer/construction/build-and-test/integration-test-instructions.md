# Integration Test Instructions: US-0907

**Collaborator:** aidlc-quality-agent

The joins this story adds, and the test that covers each:

| Join | Covered by |
|---|---|
| Config watcher → renderer: a write under `scopes/` sends `plan:composed` and `plan:recomposed` with `{ projectId, paths }` | `tests/main/ipc.test.js` ("a plan file change also sends plan:composed …") |
| Preload → designer: `onPlanComposed` / `onRecomposed` | `tests/renderer/PlanDesigner.test.jsx` (mocked bridge) |
| Designer → agent tab: Compose and `--skip` type into the tab without submitting | `tests/renderer/PlanDesigner.test.jsx` (FR2, FR4) |

By hand, in the built app: open a plan, type a request, press Compose, run it in the agent tab, and check that the added and removed stages are marked and that Before/After switches the view. On a running intent, turn a stage off and check that `--skip <slug>` is typed and the stage stays dashed until the plan is rewritten.
