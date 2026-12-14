# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-14
- Commit: 2895d6ba7c007b46df948fe9dd7e20007385219e
- Intent: free-flight-filter (`261214-free-flight-filter`, US-1510)

Focused scan of the Free flight session-filtering area: the journal writer, the session reader and its single membership rule, the turn classifier, the audit-turn reader, the transcript backfill, the two caches, the weekly share, the timeline span builder and the view. Existing store status was STALE; the previous deep coverage (US-1412 renderer, US-1509 Free flight, US-0428 Astrometrics, US-0807, EPIC-14, US-0608 and the earlier runs) is demoted to shallow. No tests, builds, screenshots or application programs were run. Existing prose outside this focused area is retained in the durable CodeKB.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: free-flight-filter
fingerprint: f27cf4c410e893b3798462abda75fb88d89948e8
analyzed:
  paths:
    - src/main/freeSessions.js
    - src/main/freeShareCache.js
    - src/main/journal.js
    - src/main/journalBackfill.js
    - src/main/auditTurns.js
    - src/main/parsers/journalSpans.js
    - src/shared/freeShare.js
    - src/shared/turnKind.js
    - src/renderer/FreeFlightView.jsx
    - tests/main/freeSessions.test.js
    - tests/main/freeShare.test.js
    - tests/main/freeShareCache.test.js
    - tests/main/turnKind.test.js
    - tests/main/journal.test.js
    - tests/main/auditTurns.test.js
    - tests/renderer/FreeFlightView.test.jsx
    - tests/e2e/freeFlight.spec.js
  components:
    - Journal Writer
    - Free Sessions Reader
    - Turn Classifier
    - Audit Turns Reader
    - Transcript Backfill
    - Free Share Cache
    - Free Share Rules
    - Journal Span Builder
    - FreeFlightView
    - Free Flight Tests
shallow:
  paths:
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
    - src/renderer/IntentList.jsx
    - src/renderer/IntentDetail.jsx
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
```

## Notes on the scope

- The 15 paths the previous run analyzed (`src/renderer/Speckit*.jsx`, `ProjectView.jsx`, `FreeFlightView.jsx`, `IntentList.jsx`, `IntentDetail.jsx`, `Lcars.jsx`, `App.jsx`, `theme.css` and four renderer tests at `tests/renderer/`) are demoted to `shallow.paths`, except those this run analyzed again: `src/renderer/FreeFlightView.jsx` and `tests/renderer/FreeFlightView.test.jsx`.
- `src/main/ipc.js`, `src/main/projectService.js`, `src/main/git.js` and the other main-process modules stay shallow: only the `freeflight:*` and journal/backfill block of `ipc.js` (`:740-979`) was read, and the rest by import and signature.
- `tests/main/` and `tests/e2e/` remain shallow as directories even though eight specific files inside them are analyzed; the specific files are the analyzed entries.
- The four newly shallow paths are the modules this scan touched only at their boundary: `parsers/spans.js` (the turn-span reader the timeline path also uses), `promotions.js` (the store behind `promotedTo`), `shared/agentText.js` (the row-title sanitiser) and `platforms/` (the pull-request readers behind `matchPull`).
