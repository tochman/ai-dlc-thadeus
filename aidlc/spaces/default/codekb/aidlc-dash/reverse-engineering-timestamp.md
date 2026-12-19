# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-19
- Commit: 7bc7bd56ff59049ebec7f9bd01e056ee8e5277d2
- Intent: v049-fixes (`261219-v049-fixes`, US-0098, US-0099, US-0100)

Focused scan of the Free flight membership path (journal writer, adapters, reader, backfill, turn classifier, qualification rule), the Free flight and intent list/detail views, the Astrometrics view and scene, and the built-app e2e tests. Existing store status was STALE; the previous deep coverage (US-1510 and earlier) is demoted to shallow. No tests, builds, screenshots or application programs were run. Prior prose is kept; this run's findings are in each artifact's "v0.4.9 focused scan addendum".

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: v049-fixes
fingerprint: ce2fc84a1105d5bc506e10b03ef35181d1093c38
analyzed:
  paths:
    - src/main/freeSessions.js
    - src/main/journalBackfill.js
    - src/main/journal.js
    - src/main/agentAdapters.js
    - src/shared/turnKind.js
    - src/shared/freeQualification.js
    - src/renderer/FreeFlightView.jsx
    - src/renderer/IntentDetail.jsx
    - src/renderer/IntentList.jsx
    - src/renderer/PulseView.jsx
    - src/renderer/pulse/scene.js
    - tests/e2e/freeFlight.spec.js
    - tests/e2e/intentLayout.spec.js
    - tests/e2e/bridgeLook.spec.js
  components:
    - Journal Writer
    - Agent Adapters
    - Free Sessions Reader
    - Transcript Backfill
    - Turn Classifier
    - Free Qualification Rule
    - FreeFlightView
    - IntentList
    - IntentDetail
    - PulseView
    - Pulse Scene
    - End-to-end Tests
shallow:
  paths:
    - src/main/freeShareCache.js
    - src/main/auditTurns.js
    - src/main/parsers/journalSpans.js
    - src/shared/freeShare.js
    - tests/main/freeSessions.test.js
    - tests/main/freeShare.test.js
    - tests/main/freeShareCache.test.js
    - tests/main/turnKind.test.js
    - tests/main/journal.test.js
    - tests/main/auditTurns.test.js
    - tests/renderer/FreeFlightView.test.jsx
    - src/main/ipc.js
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
    - src/renderer/SpeckitFeatures.jsx
    - src/renderer/SpeckitFeatureDetail.jsx
    - src/renderer/SpeckitShell.jsx
    - src/renderer/SpeckitProgress.jsx
    - src/renderer/ProjectView.jsx
    - src/renderer/Lcars.jsx
    - src/renderer/App.jsx
    - src/renderer/theme.css
    - tests/renderer/SpeckitFeatures.test.jsx
    - tests/renderer/SpeckitShell.test.jsx
    - tests/renderer/ProjectView.test.jsx
    - src/main/parsers/spans.js
    - src/main/promotions.js
    - src/shared/agentText.js
    - src/main/platforms/
    - playwright.config.mjs
```

## Notes on the scope

- The US-1510 run's analyzed paths that were not read again (`freeShareCache.js`, `auditTurns.js`, `parsers/journalSpans.js`, `shared/freeShare.js`, the seven unit test files) are demoted to `shallow.paths`.
- `src/renderer/pulse/vendor/`, the other e2e specs, `src/main/pulse.js` (agent naming only), `src/renderer/theme.css` (legend rules only) and `playwright.config.mjs` were skimmed at their boundary and stay shallow.
