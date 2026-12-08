# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-08
- Commit: 6ea7890381bbf1f6110f4e83b366e9e064139452
- Intent: free-flight-overhaul (`261208-free-flight-overhaul`, US-1509)

This was a focused scan of the Free flight view and what it must match. It covered the view, the intents list and detail, the LCARS primitives, the arm, the project layout and the terminal CSS, the main-side session reader, the transcript backfill, the turn classifier and the `freeflight:*` IPC handlers. The store was stale, so this block records only the eleven paths read deeply in this run. The prior run's analyzed paths and the prior shallow paths are recorded as shallow, without the paths that this run read deeply. Prose outside this area is preserved. The developer did both the scan and the synthesis; the architect was not dispatched. No tests, builds or application programs were run.

- `src/renderer/theme.css` was read only for the layout, drawer, row, Free flight and terminal rules.
- `src/main/ipc.js` was read only for the `freeflight:*` handlers, `startBackfill` and the free-turn token bucket.

### Previous Run Notes (2026-12-07)

The prior focused scan (astrometrics-profiling, US-0428, at `eaa7f03`) covered `src/renderer/pulse/scene.js`, `src/renderer/PulseView.jsx`, `src/main/pulse.js`, `src/main/opencodeActivity.js`, `src/main/teamActivity.js` and `scripts/perf.mjs`. Those paths are now shallow. Earlier runs are summarised in their own sections of the other files.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: free-flight-overhaul
fingerprint: b1145174252a8dee2f2ebd63587d443f91be6cf9
analyzed:
  paths:
    - src/renderer/FreeFlightView.jsx
    - src/renderer/IntentList.jsx
    - src/renderer/IntentDetail.jsx
    - src/renderer/Lcars.jsx
    - src/renderer/ProjectView.jsx
    - src/renderer/App.jsx
    - src/renderer/theme.css
    - src/main/freeSessions.js
    - src/main/journalBackfill.js
    - src/shared/turnKind.js
    - src/main/ipc.js
  components:
    - FreeFlightView
    - IntentList
    - IntentDetail
    - LCARS Primitives
    - ProjectView
    - App Shell
    - Theme Stylesheet
    - Free Sessions Reader
    - Transcript Backfill
    - Turn Classifier
    - IPC Router
shallow:
  paths:
    - src/renderer/pulse/scene.js
    - src/renderer/PulseView.jsx
    - src/main/pulse.js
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
    - src/renderer/StoryComments.jsx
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
