# Code Structure

## Layout

```
src/
  main/            Electron main process (41+ modules, plus parsers/ and platforms/)
    parsers/       pure parsers: audit, state, runtimeGraph, pipeline, intents, units, ledger, features, releases, auditCost, agentProgress, velocity
    platforms/     GitHub, GitLab and Bitbucket pull-request readers (US-1201)
    agent*.js      agent dialogs (US-0506), the handoff signals (US-0213), activity (US-0214) and agent progress (US-0507)
    planning*.js   the release planning record and its commit and push cycle (US-0606, US-0607)
    costRules.js   the THADEUS cost rule pack (US-0212)
    pulse.js       the Astrometrics (Pulse) store, hub and path classifier (US-0418 to US-0427)
    opencodeActivity.js  opencode's stored timeline as tool events (US-0058, US-0061)
    journal*.js, freeSessions.js  the session journal (US-1501), its transcript backfill (US-1504) and the Free flight reader (US-1503, US-0081)
  preload/index.js window.bridge (188 lines at `90031e2`)
  renderer/        React views and helpers, editor/ subfolder, theme.css, pure helpers (*.js)
    PulseView.jsx  the Astrometrics view
    FreeFlightView.jsx  the Free flight view (US-1503, US-1507)
    pulse/         scene.js (the Astrometrics scene and frame drawing) and vendor/ (pretty-events drawing code, MIT)
  shared/          pure modules for both sides (incl. configTables.js, costRules.js, agentActivity.js); locales/sv.json, en.json
scripts/           build and CI helpers; perf.mjs and perf-lib.mjs (the perf baseline runner, US-0080, US-0427)
.thadeus/hooks/    dialog.sh, the hook script the app installs into projects
tests/main, tests/renderer, tests/e2e, tests/helpers, tests/fixtures
docs/              FEATURES.md, features/epic-*.md, releases/, perf/baseline.md, screenshots/
build/             icon sources
```

The module and test counts are from `2b5d6a4`. The `90031e2` run (EPIC-14) read the detection, watcher, settings, IPC, terminal-command and token-log area (see `reverse-engineering-timestamp.md`); everything else is from earlier scans.

## US-1509 Focused Area (Free flight, read at `6ea7890`)

Read deeply:
- `src/renderer/FreeFlightView.jsx` (225 lines). It has one default export and three private components: `SessionRow`, `SessionDetail` and `RebuiltBadge`. There are no memo, no filters and no entrance.
- `src/renderer/IntentList.jsx` (394 lines), the reference list. It has memoised `IntentRow` (`memoByValue`), `sortIntents`, `filterIntents`, `SelectBar` and `ParkedMark`.
- `src/renderer/IntentDetail.jsx`, the reference detail. It uses `DiagonalFrame` with readouts, chips and tiles (`Block`), and `TabIn`.
- `src/renderer/Lcars.jsx`: the primitives.
- `src/renderer/ProjectView.jsx` and `src/renderer/App.jsx`: the mounting and the arm.
- `src/renderer/theme.css`: only the layout, drawer, row, Free flight and terminal rules.
- `src/main/freeSessions.js` (325 lines): the journal reader with a byte-offset cache, titles, and `listFreeSessions`.
- `src/main/journalBackfill.js` (413 lines): transcript to journal lines.
- `src/shared/turnKind.js` (99 lines): `classifyTurns`, pure.
- The `freeflight:*` handlers in `src/main/ipc.js`.

Classification:
- `FreeFlightView.jsx` is a view.
- `freeSessions.js` is a repository (journal and titles) plus a service (`listFreeSessions`).
- `journalBackfill.js` is a service with pure parsers (`linesOfTranscript`, `planBackfill`).
- `turnKind.js` is a pure model.

Pattern gaps against the reference views:
- Free flight borrows `setup-actions`, `refresh-list`, `refresh-error`, `btn` and `btn-link` from unrelated views. The reference views use `Pill`, `lcars-input` in a `.field`, `lcars-chips`, `Block` tiles and `DiagonalFrame`.
- See `component-inventory.md` ("Free flight vs the intents list").

## US-0428 Focused Area (Astrometrics, read at `eaa7f031`)

The scan read six files deeply:
- `src/renderer/pulse/scene.js` (2146 lines): pure geometry and layout helpers (`projectTilt`, `fitRing`, `placeCloud`, `floatSpheres`, `cloudSpheres`, `admitFlashes`, `boltPath`), the scene builder (`buildScene`), the frame (`drawFrame` and its private `draw*` helpers), `isSettled`, `hitTest` and `readouts`. Module-level caches: `FITTED`, `netCache`, `RING_CACHE`, `SEEN`, `SHOWN`, `MEASURERS`.
- `src/renderer/PulseView.jsx` (607 lines): one component; snapshot state, focus filter, scene memo, the stage fit (ResizeObserver, MutationObserver, window resize), the draw loop effect, pointer handlers, zoom, the LCARS frame and the HUD arm.
- `src/main/pulse.js` (266 lines): `createPulseStore`, `createPulseHub`, `wirePulse`, `pulsePaths`, `byFolder`.
- `src/main/opencodeActivity.js` (80 lines): `opencodeActivityEvents`, pure.
- `src/main/teamActivity.js` (222 lines): US-1201 team collaboration. It is not part of Astrometrics.
- `scripts/perf.mjs` (437 lines): the Playwright Electron perf runner.

Classification: `pulse.js` is a service (store and hub) plus a pure classifier; `scene.js` is a pure-ish drawing module (it holds module-level caches and draws on a canvas); `PulseView.jsx` is a view. The rest of this file keeps earlier findings, not re-verified in this run.

## US-0807 Focused Area

## US-1412 Focused Area (Spec Kit overview)

Deep-read renderer files: `SpeckitFeatures.jsx`, `SpeckitFeatureDetail.jsx`, `SpeckitShell.jsx`, `SpeckitProgress.jsx`, `ProjectView.jsx`, `FreeFlightView.jsx`, `IntentList.jsx`, `IntentDetail.jsx`, `Lcars.jsx`, `App.jsx` (arm/view context), and the relevant Spec Kit, FreeFlight and shared layout rules in `theme.css`. Relevant tests read: `SpeckitFeatures.test.jsx`, `SpeckitShell.test.jsx`, `ProjectView.test.jsx` and `FreeFlightView.test.jsx`.

Classification: the four `Speckit*.jsx` files are renderer views/components; `ProjectView.jsx` composes/routes views; `IntentList.jsx`, `IntentDetail.jsx`, `FreeFlightView.jsx` and `Lcars.jsx` are renderer views/shared UI; `App.jsx` is the application shell; `theme.css` is static styling; the four test files are renderer tests. The selected Spec Kit detail presently places flow steps and all task phases inline, followed by its read-only file list. Task checkboxes are disabled/read-only. `SpeckitShell` places the progress readout above that feature interface.

The focused scan read five files: `src/main/projectService.js` (intent data/service), `src/main/ipc.js` (Electron IPC handlers and service wiring), `src/renderer/ResumeButton.jsx` (resume UI/orchestration), `src/renderer/AgentDialog.jsx` (agent-event dialog), and `src/shared/harnesses.js` (shared harness/command table). `ResumeButton` calls the bridge for an unpark and then resolves the command from the selected terminal harness; the shared table supports AI-DLC commands for Claude Code and opencode. The rest of this inventory retains earlier scan findings and was not re-verified in this run.

## File Classification

| Category | Files |
|---|---|
| Controller/Handler | `src/main/ipc.js`, `src/main/agentIpc.js`, `src/preload/index.js`, `src/main/menu.js` |
| Service/UseCase | `projectService.js`, `features.js`, `releases.js`, `planningSync.js`, `teamActivity.js`, `agentProgress.js`, `setup.js`, `plans.js`, `modelChoice.js`, `aidlcWrite.js`, `aidlcConfig.js`, `aidlcUpdate.js`, `costRules.js`, `updater.js`, `notify.js`, `agentEvents.js`, `agentPermissions.js`, `agentReplies.js`, `agentHooks.js`, `pulse.js` |
| Repository/DAO | `projectAccess.js` (read), `fileWrite.js` (write), `planningRecord.js`, `settings.js`, `tokenReadings.js`, `usageSnapshot.js`, `credentials.js`, `git.js`, `models.js` |
| Model/Parser | `src/main/parsers/*`, `questions.js`, `agentAdapters.js`, `opencodeActivity.js`, `src/shared/agentActivity.js`, `src/shared/turnKind.js` |
| Free flight (US-1503, US-1504) | `src/main/freeSessions.js` (repository and service), `src/main/journalBackfill.js` (service), `src/renderer/FreeFlightView.jsx` (view) |
| Utility | `exec.js`, `tools.js`, `harness.js`, `watcher.js`, `pty.js`, `agentChannel.js`, `agentTiming.js`, `src/shared/*`, renderer `format.js`, `tooltipPlacement.js`, `terminalControl.js`, `picker.js`, `tokenFlow.js`, `tokenChart.js`, `storyFilter.js`, `workflowBusy.js`, `tokens.js`, `pulse/scene.js`, `pulse/vendor/*` |
| View | `src/renderer/*.jsx` (including `PulseView.jsx`), `src/renderer/editor/*` |
| Configuration | `package.json`, `electron.vite.config.mjs`, `electron-builder.yml`, `vitest.config.mjs`, `eslint.config.mjs`, `.prettierrc.json`, `.nvmrc`, `.github/workflows/release.yml` |
| Static/Asset | `theme.css`, `index.html`, `build/`, `locales/*.json`, `.thadeus/hooks/dialog.sh` (shipped as text) |
| Test | `tests/**` |
| Tooling | `scripts/perf.mjs`, `scripts/perf-lib.mjs` |

## Code Patterns

- **Header comments name the story and requirement** (`US-0209 FR1.4`). Exported functions carry JSDoc.
- **Pure first**: parsers and helpers take parsed values and return plain objects, and are tested directly.
- **Never-throw readers** (`readJsonSafe` returns `{ok, missing, error}`), with the last good value in module-level caches.
- **Fixed CLI commands from tables**: the renderer sends a small change object. Main refuses unknown fields and values before anything runs. Commands come in pairs: `--yes` and `--dry-run`.
- **Results as values**: `run()` and `apply()` return `{ok, command, output}` or `{ok: false, command, error}`. Planning returns `{ok, inPlace, error?}`, `{conflict: rel}`, or a cycle result `{reapplied, pending, pushed?, noRemote?, merged?, prOffer?, error?: {kind, reason?, files?}}`.
- **Exec**: `runFixed(file, args[], {cwd, timeout, exec, env, maxBuffer})` uses execFile with no shell and the login-shell PATH. `exec` is injectable, so the tests run no real CLI. `planningSync.test.js` runs real git instead, against a local bare origin.
- **Hash-checked, atomic writes**: `writeFileSafe(root, rel, content, {expectMtime, expectHash})` compares the mtime first, then the sha256. A mismatch is `{conflict: true, disk}`. `writeAtomic` writes a temp file, then renames it. `releases.js` passes only `expectHash`, so it always hashes.
- **Serialised work**:
  - `serial(root, fn)` chains one planning operation per root in the process.
  - `planningRecord.update` has one write queue for all roots.
  - `settings.update()` queues writes too.
- **Per-project state in `ipc.js`**: the `projects` map holds the root, space, watchers (`watcher`, `featuresWatcher` with `featuresKey`), sender, `intentChangedAt`, cached `harnesses`, `models` and `modelOptions`, pending previews and `questions`.
- **Baseline then alert**: `refreshQuestions` adds every id of a project's first computation to `startedWith`. Only ids that appear after it alert.
- **Hook events**: the shell hook copies, the pure adapter reads, the store decides.
- **Settings**: `sanitize`/`sanitizeProject` keep known keys only. `settingsNow()` is a synchronous copy for main.
- **i18n**: every user text goes through `t()`. `tests/main/i18nKeys.test.js` checks that the key sets match. Planning keys are under `features.planning.*` and `features.release.*`.
- **`data-testid`** is `<component>-<role>` in kebab-case (`planning-sync`, `planning-pending`, `planning-push-now`, `planning-error`, `releases-add-story`, `releases-remove-story`, `features-view-release-picker`). Deliberate shortcuts carry a `ponytail:` comment naming the ceiling.
- **Views**:
  - A project view is a `view === '<id>'` branch in `ProjectView.jsx`, with an `ArmBlock` in `App.jsx`.
  - Configuration sections come from `PROJECT_SECTIONS` in `ProjectSettingsView.jsx`.
  - A settings section is a `<form>` with `Section`, `RadioBlocks` and `useSectionSave`.
- **LCARS primitives** live in `Lcars.jsx`. Tooltips go only through `Tooltip.jsx`.
- **Canvas drawing (Astrometrics)**: an immediate-mode redraw of the whole canvas per frame, in CSS pixels under a device-pixel-ratio transform; time (`now`) is passed in so every effect is a pure function of time plus the last frame's spheres; reduced motion is `motion = false`, which freezes time and draws one frame per change; every effect names its rate cap (at most 3 Hz flicker, NFR6) and alpha cap (`FLASH_ALPHA = 0.8`).

## Where EPIC-14 Lands (read at `90031e2`)

The assumption map is in `architecture.md`; the blast radius per file is in `dependencies.md`. By layer:
- **Detection and the value**: `projectService.detectProject` gains `.specify/` (and `.specify/feature.json`). The app's framework value is kept in a repo file the app writes after a confirm (US-1408). The app's own files already live in `.thadeus/`, written with `resolveInRoot` and `writeAtomic` as `tokenReadings.recordReading` does. `settings.sanitizeProject` keeps the per-machine settings.
- **Main wiring**: `ipc.js` `project:open` chooses a Spec Kit watcher (`specs/`, `.specify/`) beside `watchSpace` and `watchForSetup`, and gives it a push such as `project:changed`. `watchForAidlc` learns `.specify/`. `refreshQuestions`, `agents:*` and `tokens:readings` get a Spec Kit branch or an explicit "nothing known" answer.
- **New pure parsers** (the pattern of `parsers/state.js` and `audit.js`):
  - `specs/<n>-<name>/` folders, with `feature.json` naming the active one;
  - `tasks.md` (phase headings, `- [ ] T001 [P] [US1] …`), and flow steps worked out from which files exist;
  - `extensions.yml`, for which no YAML library is installed.
- **Setup**: `setup.js` has the preview, then apply, pattern (`getSetupInfo`, `runSetup` with `runFixed` and fixed arrays). `specify init --integration <claude|opencode>` follows it. `tools.js` needs a `specify` tool id.
- **Commands**: `shared/harnesses.js` `commands` gains a Spec Kit family per harness beside `aidlc`, plus a helper like `harnessCommand`. `ResumeButton.jsx` and `TerminalPanel.jsx` `QUICK_COMMANDS` pick the family from the framework.
- **Renderer**: `App.jsx` and `ProjectView.jsx` swap `isAidlc` for the framework, with one shared view table. They add Spec Kit blocks (features, constitution) as `ArmBlock`s and `view === '<id>'` branches, a `useSpecKit` hook like `useProject`, and a framework choice and switch (US-1406, US-1407) as LCARS dialogs, not `window.confirm`.
- **Locales**: new keys in both `sv.json` and `en.json` (`i18nKeys.test.js`).

## Where US-0608 Landed (kept from `39a3dbf`, not re-verified)

- `src/main/planningRecord.js`: a new kind for a file change that cannot be replayed (`{rel, baseHash, content}`), or kinds for the other edits (markers, criteria, new story). It needs a write queue per project, and a way to tell a story's own change from another one.
- `src/main/planningSync.js`:
  - apply and commit the new kinds;
  - group a short window into one commit (`subjectOf` already joins releases);
  - keep the non-story changes out of the story's tree;
  - on a conflict, keep both versions.
- `src/main/ipc.js`:
  - record a change in `file:write` (`:1008`) and in the docs watcher (`syncFeaturesWatch`, `:308`);
  - push the planning status to the renderer after every cycle (`planning.run`, `:568`);
  - make `planningStatus` carry per-change detail (stories, target).
- `src/main/fileWrite.js`: likely no change; the caller records first. `writeAtomic` is already shared.
- `src/renderer/FeaturesView.jsx` and `useFeatures.js`:
  - a live, always-visible waiting list (stories, target, Push now);
  - lock writes until the result's own reload, not any reload;
  - ignore out-of-order `loadFeatures` replies;
  - give `ReleasePicker` the same lock.
- `src/preload/index.js`: an `onPlanningStatus` subscription, if the status is pushed.
- `src/shared/locales/{sv,en}.json`: new `features.planning.*` keys.
- Tests: `tests/main/planningSync.test.js`, `planningRecord.test.js`, `tests/renderer/FeaturesView.test.jsx`, `useFeatures.test.jsx`; new end-to-end tests (Playwright `_electron`), plus `package.json` and the `verify` job.

## Where US-0030 Landed (kept from `0ebb196`, not re-verified)

`src/main/agentEvents.js` (`KIND_ACTIVITY`/`feedActivity`), `src/shared/agentActivity.js` (clearing waits, last-seen time, bounded task and description), `src/main/agentAdapters.js` (`tool_input.description`), `src/renderer/AgentProgress.jsx` (join hook and audit rows), both locale files and their tests.

## Where US-0210 Landed (kept, not re-verified)

`modelChoice.js` (a `from` field), `settings.js` (the critical and economy profile fields), `ipc.js` (a check in `watchSpace`'s `onChange` with a baseline), `preload/index.js`, `ProjectSettingsView.jsx`, an LCARS question dialog, and both locale files.

## US-1412 focused scan addendum

### Focused Renderer Area (US-1412)

| File | Classification | Responsibility |
|---|---|---|
| `src/renderer/SpeckitFeatures.jsx` | View | Load/refresh features, selection, archived filter, errors, feature count and artifact opening. |
| `src/renderer/SpeckitFeatureDetail.jsx` | View component | Render file-derived flow, tasks, next command and read-only file links. |
| `src/renderer/SpeckitShell.jsx` | View composition | LCARS frame and heading; places progress before features. |
| `src/renderer/SpeckitProgress.jsx` | View | Fetch and refresh active agent progress and waiting-question summary. |
| `src/renderer/ProjectView.jsx` | View router | Mount framework-specific view and shared project surfaces. |
| `src/renderer/FreeFlightView.jsx` | View | Drawer/list and selected-session detail reference for the newer LCARS layout. |
| `src/renderer/IntentList.jsx` | View | Searchable/filterable/sortable AI-DLC intent drawer and progress rows. |
| `src/renderer/IntentDetail.jsx` | View | Diagonal-frame intent detail with progress and tabs. |
| `src/renderer/Lcars.jsx` | Shared UI | Frame, drawer, block, readout, tab and progress primitives. |
| `src/renderer/App.jsx` | Application shell | Project tabs, arm navigation and framework-specific view selection. |
| `src/renderer/theme.css` | Static styling | LCARS tokens, project layout, feature, intent and FreeFlight rules. |
| `tests/renderer/SpeckitFeatures.test.jsx` | Test | Feature selection, flow/tasks, read-only artifacts, refresh, errors and archive behavior. |
| `tests/renderer/SpeckitShell.test.jsx` | Test | Shell framing, region label and current progress-before-features order. |
| `tests/renderer/ProjectView.test.jsx` | Test | Project framework routing and Spec Kit shell mounting. |
| `tests/renderer/FreeFlightView.test.jsx` | Test | Drawer/detail layout and current LCARS behavior. |

### Patterns and dependency path

`App.jsx` → `ProjectView.jsx` → `SpeckitShell.jsx` → `SpeckitProgress.jsx` and `SpeckitFeatures.jsx` → `SpeckitFeatureDetail.jsx`, LCARS primitives and `ArtifactReader.FileView`. The Spec Kit components use translated UI strings; selected feature state is local and refreshed from the project bridge. AI-DLC uses `IntentList` + `IntentDetail`; FreeFlight uses `ListDrawer`, row primitives and a `DiagonalFrame` detail. Existing broader repository structure and prior scan findings remain in the durable CodeKB.

### Layout comparison

- Spec Kit: generic `Frame`, title, standalone progress strip, then `.speckit-layout` with a 260px feature navigation column and selected-feature detail; flow/tasks/files are inline in that detail.
- AI-DLC: `.project-body` with `IntentList` in a `ListDrawer` beside `IntentDetail` in a `DiagonalFrame` with tabs.
- FreeFlight: same `.project-mode > .project-body` and drawer/detail split; session detail uses `DiagonalFrame` and selectable tabs.
- Shared style contract: LCARS palette/spacing/shape tokens; state is not conveyed by color alone; content is not boxed into generic cards.
