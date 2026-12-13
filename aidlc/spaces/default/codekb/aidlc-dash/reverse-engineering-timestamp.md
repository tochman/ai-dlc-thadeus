# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-13
- Commit: 5247330085b86398feb0f531e19e5b9cd0cee1c2
- Intent: speckit-overview (`261213-speckit-overview`, US-1412)

Focused renderer scan comparing the Spec Kit project overview with the AI-DLC intent list/detail and FreeFlight. Existing store status was STALE; previous deep coverage is demoted to shallow. No tests, builds, screenshots or application programs were run. Existing prose outside this focused area is retained in the durable CodeKB.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: speckit-overview
fingerprint: 428d9ccbf26dd0d13f88769aa996550531a0feeb
analyzed:
  paths:
    - src/renderer/SpeckitFeatures.jsx
    - src/renderer/SpeckitFeatureDetail.jsx
    - src/renderer/SpeckitShell.jsx
    - src/renderer/SpeckitProgress.jsx
    - src/renderer/ProjectView.jsx
    - src/renderer/FreeFlightView.jsx
    - src/renderer/IntentList.jsx
    - src/renderer/IntentDetail.jsx
    - src/renderer/Lcars.jsx
    - src/renderer/App.jsx
    - src/renderer/theme.css
    - tests/renderer/SpeckitFeatures.test.jsx
    - tests/renderer/SpeckitShell.test.jsx
    - tests/renderer/ProjectView.test.jsx
    - tests/renderer/FreeFlightView.test.jsx
  components:
    - Spec Kit Feature Overview
    - Spec Kit Feature Detail
    - Spec Kit Shell
    - Spec Kit Progress
    - ProjectView
    - FreeFlightView
    - IntentList
    - IntentDetail
    - LCARS Primitives
    - App Shell
    - Theme Stylesheet
shallow:
  paths:
    - src/main/freeSessions.js
    - src/main/journalBackfill.js
    - src/shared/turnKind.js
    - src/main/ipc.js
    - src/main/pulse.js
    - src/renderer/pulse/scene.js
    - src/main/opencodeActivity.js
    - src/main/teamActivity.js
    - scripts/perf.mjs
    - src/main/projectService.js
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
    - src/renderer/Pipeline.jsx
    - src/renderer/ArtifactReader.jsx
    - src/renderer/SetupAidlc.jsx
    - src/renderer/ConfigView.jsx
    - src/renderer/TokenView.jsx
    - src/renderer/AgentProgress.jsx
    - src/renderer/TokenDetail.jsx
    - src/main/exec.js
    - src/renderer/FeaturesView.jsx
    - src/shared/alertPlan.js
    - src/main/sessionHandoff.js
    - src/shared/agentActivity.js
    - src/renderer/AgentProgress.jsx
    - src/renderer/TokenDetail.jsx
    - src/main/modelChoice.js
    - src/main/models.js
    - src/main/aidlcWrite.js
    - src/main/features.js
    - src/main/git.js
    - src/main/aidlcConfig.js
    - src/main/costRules.js
    - src/main/aidlcUpdate.js
    - src/renderer/useFeatures.js
    - src/renderer/ProjectSettingsView.jsx
    - src/renderer/ConfigEdit.jsx
    - src/renderer/StoryComments.jsx
    - src/shared/locales/
    - docs/
    - build/
    - tests/main/
    - src/renderer/pulse/vendor/
    - scripts/perf-lib.mjs
    - docs/perf/
    - src/main/index.js
    - tests/e2e/
```
```
