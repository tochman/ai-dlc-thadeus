# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-07
- Commit: eaa7f0315ca4bfee2c39eb6047eb6615f7152b46
- Intent: astrometrics-profiling (`261207-astrometrics-profiling`, US-0428)

Focused scan of the Astrometrics (Pulse) area for performance: the render loop and frame cap, per-frame drawing cost, React re-renders around PulseView, main-process touch handling and IPC volume, and how `scripts/perf.mjs` measures. The store was stale, so this block records only the six paths deeply read for this run; the prior analyzed paths and the prior shallow paths are recorded as shallow, and prose outside this area is preserved. The developer link performed both scan and synthesis; the architect was not dispatched. No tests, builds, perf runs or application programs were run.

### Previous Run Notes (2026-11-28)

The prior focused scan (harness-handoff, US-0807, at `434247b`) covered the cross-harness parked-intent resume path: `projectService.js`, `ipc.js`, `ResumeButton.jsx`, `AgentDialog.jsx` and `shared/harnesses.js`. Those are now shallow. Earlier runs (2026-11-19 and before) are summarised in their own sections of the other files.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: astrometrics-profiling
fingerprint: 4f9139489adecf3e56125ee96ae2fe56a26f0a9c
analyzed:
  paths:
    - src/renderer/pulse/scene.js
    - src/renderer/PulseView.jsx
    - src/main/pulse.js
    - src/main/opencodeActivity.js
    - src/main/teamActivity.js
    - scripts/perf.mjs
  components:
    - Pulse Hub
    - Opencode Activity Mapper
    - Team Activity
    - PulseView
    - Pulse Scene
    - Perf Runner
shallow:
  paths:
    - src/main/projectService.js
    - src/main/ipc.js
    - src/renderer/ResumeButton.jsx
    - src/renderer/AgentDialog.jsx
    - src/shared/harnesses.js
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
    - src/renderer/pulse/vendor/
    - scripts/perf-lib.mjs
    - docs/perf/
    - src/main/index.js
    - tests/e2e/
```
