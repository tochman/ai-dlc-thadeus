# Reverse Engineering Timestamp

## Run Record

- Date: 2026-11-28
- Commit: 434247b9c15e0de4b60c1623439344bdb632957a
- Intent: harness-handoff (`261128-harness-handoff`, US-0807)

Focused scan of the cross-harness parked-intent resume path. The store was stale, so this block records only the five paths deeply read for this run; prior analyzed paths and prior shallow paths are recorded as shallow, and existing prose outside this area is preserved. Scan and synthesis were both performed by the developer link; the architect was not dispatched. No tests, builds, or application programs were run.

### Previous Run Notes (2026-11-19)

The prior focused scan covered AI-DLC assumptions in project detection, intent and audit readers, watchers, project settings, IPC wiring, terminal commands, token log, waiting questions, agent progress, and left-arm view routing. It merged onto the store from the US-0031 scan at `6ec3546`. That store was stale, so only that run's coverage was verified; earlier analyzed paths were demoted to shallow except `App.jsx`, which was analyzed again. Prose outside that area was retained. The developer performed both scan and synthesis because collaborators were off.

Previously read line by line: `projectService.js`, `projectAccess.js`, `watcher.js`, `settings.js`, `preload/index.js`, `setup.js`, `harness.js`, `tokenReadings.js`, `tokenHistory.js`, `questions.js`, `agentProgress.js`, `parsers/{audit,intents,state,pipeline,units}.js`, `ProjectView.jsx`, `ResumeButton.jsx`, `useProject.js`, `terminalControl.js`, `shared/harnesses.js`; by sections: `ipc.js`, `App.jsx`. Previously skimmed or listed areas remain recorded as shallow below. `node_modules/`, `out/`, `dist/`, `coverage/`, `tests/.tmp/`, `.claude/`, and the rest of AI-DLC's install/workspace were not opened.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: harness-handoff
fingerprint: e8976aef6ee6cd94e8398298638e37f0dd9fdb5e
analyzed:
  paths:
    - src/main/projectService.js
    - src/main/ipc.js
    - src/renderer/ResumeButton.jsx
    - src/renderer/AgentDialog.jsx
    - src/shared/harnesses.js
  components:
    - Project Service
    - IPC Router
    - ResumeButton
    - AgentDialog
    - Harness Table
shallow:
  paths:
    - src/main/projectAccess.js
    - src/main/watcher.js
    - src/main/settings.js
    - src/preload/index.js
    - src/main/setup.js
    - src/main/harness.js
    - src/main/tokenReadings.js
    - src/main/tokenHistory.js
    - src/main/questions.js
    - src/main/agentProgress.js
    - src/main/parsers/audit.js
    - src/main/parsers/intents.js
    - src/main/parsers/state.js
    - src/main/parsers/pipeline.js
    - src/main/parsers/units.js
    - src/renderer/App.jsx
    - src/renderer/ProjectView.jsx
    - src/renderer/useProject.js
    - src/renderer/terminalControl.js
    - src/renderer/ReplyPage.jsx
    - src/main/agentEvents.js
    - src/shared/agentOrder.js
    - src/main/agentHooks.js
    - src/main/agentAdapters.js
    - src/main/parsers/runtimeGraph.js
    - src/main/parsers/ledger.js
    - src/main/parsers/auditCost.js
    - src/main/parsers/velocity.js
    - src/main/parsers/features.js
    - src/renderer/TerminalPanel.jsx
    - src/renderer/TerminalContext.jsx
    - src/renderer/IntentList.jsx
    - src/renderer/IntentDetail.jsx
    - src/renderer/Pipeline.jsx
    - src/renderer/ArtifactReader.jsx
    - src/renderer/Lcars.jsx
    - src/renderer/SetupAidlc.jsx
    - src/renderer/ConfigView.jsx
    - src/renderer/TokenView.jsx
    - src/main/menu.js
    - src/main/planningRecord.js
    - src/main/planningSync.js
    - src/main/fileWrite.js
    - src/main/releases.js
    - src/main/parsers/releases.js
    - src/renderer/FeaturesView.jsx
    - .github/workflows/release.yml
    - package.json
    - src/main/agentReplies.js
    - src/shared/alertPlan.js
    - src/main/sessionHandoff.js
    - src/shared/agentActivity.js
    - src/renderer/AgentProgress.jsx
    - src/renderer/TokenDetail.jsx
    - .thadeus/hooks/dialog.sh
    - src/main/exec.js
    - src/main/modelChoice.js
    - src/main/models.js
    - src/main/aidlcWrite.js
    - src/main/features.js
    - src/main/git.js
    - src/main/aidlcConfig.js
    - src/main/costRules.js
    - src/preload/
    - src/renderer/
    - src/renderer/useFeatures.js
    - src/renderer/ProjectSettingsView.jsx
    - src/renderer/ConfigEdit.jsx
    - src/shared/
    - src/shared/locales/
    - docs/
    - build/
    - tests/main/
    - tests/renderer/
```
