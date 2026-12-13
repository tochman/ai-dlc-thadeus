# Dependencies

The external package versions are in `technology-stack.md`. This file covers how the parts depend on each other.

## Internal Dependencies (main process)

```mermaid
flowchart TD
  IPC[ipc.js] --> PS[projectService.js]
  IPC --> FL[features.js]
  IPC --> PSY[planningSync.js]
  IPC --> PRC[planningRecord.js]
  IPC --> FW[fileWrite.js]
  IPC --> RS[releases.js]
  IPC --> GIT[git.js]
  IPC --> TA[teamActivity.js]
  IPC --> W[watcher.js]
  IPC --> SS[settings.js]
  IPC --> MC[modelChoice.js]
  IPC --> AC[aidlcConfig.js]
  IPC --> AW[aidlcWrite.js]
  IPC --> APL[agentProgress.js]
  IPC --> ES[agentEvents.js]
  IPC --> PU[pulse.js]
  IPC --> OA[opencodeActivity.js]
  IPC --> OTHER[pty, other agent and plan modules]
  PSY --> PRC
  PSY --> RS
  PSY --> FL
  PSY --> GIT
  PSY --> EX[exec.js]
  PSY --> PA[projectAccess.js]
  PRC --> FW
  RS --> FW
  RS --> FL
  RS --> PA
  RS --> PRP[parsers/releases.js]
  FW --> PA
  FW --> EX
  FL --> PRP
  PS --> PA
  MC --> EX
  GIT --> EX
  SS --> PRP
  APL --> PS
  ES --> AACT[shared/agentActivity.js]
  OA --> PU
  TA --> PA
  TA --> PS
```

Text fallback:
- `ipc.js` depends on every service: the Project Service, the Features Loader, Planning Sync and the Planning Record (the status read), the File Editor Service (`file:read`, `file:write`), the Releases Service (the rule status), the Git Reader, Team Activity, the Watcher, the Settings Store, Model Choice, the AI-DLC config reader and writer, the Agent Progress Loader, the Agent Event Store, the Pulse Hub, the Opencode Activity Mapper and the other modules.
- `planningSync.js` uses the Planning Record, the Releases Service, the Features Loader (fingerprints and fresh hashes), the Git Reader (`currentBranch`, `listReleaseTags`, `originUrl`, `pushRef`, `worktreeAdd`, `worktreeRemove`), the Exec Runner (its own git calls), and `openRoot` from Project Access. `gh` comes in through `ctx.gh` (`runGh` in `ipc.js`).
- `planningRecord.js` and `releases.js` write through `fileWrite.js` (`writeAtomic`, `writeFileSafe`). `releases.js` also writes new plan files directly with `fs.writeFile(…, {flag: 'wx'})` and deletes with `fs.unlink`.
- `parsers/releases.js` is pure and is imported by `releases.js`, `features.js`, `settings.js` and the renderer (`FeaturesView.jsx`).
- `opencodeActivity.js` imports only `pulsePaths` from `pulse.js`; `pulse.js` imports only `node:path`. `teamActivity.js` imports `projectAccess.js`, `parsers/audit.js`, `parsers/auditCost.js` and `intentsDir` from `projectService.js`.
- There is no cycle.

## Internal Dependencies (renderer)

### US-1412 Spec Kit overview dependency path

`ProjectView.jsx` imports and mounts `SpeckitShell` for the Spec Kit `specs` view. `SpeckitShell` composes `Lcars.jsx` `Frame`, `SpeckitProgress` and `SpeckitFeatures`. Progress uses `window.bridge.getAgentProgress`, `agentEvents.onChanged` and `onSpeckitChanged`; the features view uses `speckitFeatures` and `onSpeckitChanged`, and composes `SpeckitQuickCommands`, `SpeckitFeatureDetail`, `SpeckitArchive`, and `ArtifactReader.FileView`. `SpeckitFeatureDetail` uses `Lcars.jsx` `Changed`/`stagger` and `shared/speckitCommands.js`. The side-by-side reference path is `ProjectView` → `IntentList` + `IntentDetail` → LCARS drawer/frame primitives; FreeFlight likewise builds on those primitives. This focused scan does not claim a complete current dependency graph for the uninspected main-process APIs.

- `App.jsx` → `ProjectView`, `AgentDialog`, `LatestMessageStrip`, `SettingsView`, the dialogs.
- `ProjectView` → `useProject`, `useFeatures`, `IntentList`, `IntentDetail`, `FreeFlightView`, `TerminalPanel`, `FeaturesView`, `ConfigView`, `ProjectSettingsView`, `CostRulesSection`, `PlansView`, `CostPanel`, `VelocityView`, `RefreshPanel`, `MachinesView`, `EditorPanel`.
- `FeaturesView` → `parsers/releases.js` (`buildReleases`, `canDelete`, `newReleaseError`, `nextVersions`, `releaseOf`, `releaseOptions`), `StatusBadge`, `Tooltip`, and `window.bridge` directly for the release writes and the planning status.
- `IntentDetail` → `Pipeline`, `Timeline`, `BoltDag`, `ArtifactReader`, `CostTab`, `VelocityView`, `StoryComments`, `ResumeButton`, `TokenView`, `TokenDetail` → `AgentProgress`.
- `Lcars.jsx` → `Tooltip.jsx` → `tooltipPlacement.js`.
- `PulseView.jsx` → `Lcars.jsx` (`DiagonalFrame`, `Pill`, `useEntrance`), `Tooltip.jsx`, `editor/EditorContext.jsx` (`useEditor`), `pulse/scene.js`, `pulse/vendor/components/ring.js` (`createRing`), `pulse/vendor/core/random.js`, `shared/harnesses.js` (`HARNESSES`), and `window.bridge.pulse`.
- `pulse/scene.js` → `pulse/vendor/` (`callouts.js`, `exhaust.js` `eventAngle`, `scene/layout.js` `layoutSectors`, `core/math.js`, `components/canvas.js`, `core/random.js`). No React and no bridge.

## US-0428 Astrometrics Dependency Path (read at `eaa7f031`)

Hook events and the 10 s opencode poll reach the Agent Event Store, whose `onTouch`/`onActivity` feed `wirePulse` → Pulse Hub; `watchProjectFiles` (chokidar plus `git check-ignore`) feeds `hub.fileChange`. The hub pushes `pulse:changed` through the project's `sender` to `window.bridge.pulse.onChanged` → `PulseView` → `scene.js`. `scripts/perf.mjs` cuts this path in main: it replaces `pulse:list` and sends its own `pulse:changed`, so the hub, the store and the observer are not on the measured path.

## US-1509 Free Flight Dependency Path (read at `6ea7890`)

- `FreeFlightView.jsx` → `Lcars.jsx` (`ListDrawer`, `stagger` only), `Tooltip.jsx`, `format.js` (`formatUsd`), `AgentHooksPreview.jsx` (`harnessLabel`), `editor/EditorContext.jsx` (`useEditor`), `shared/i18n.js` (`locale`), `window.bridge.freeFlight` and `window.bridge.agentActivity`. It does not import `DiagonalFrame`, `Block`, `Pill`, `Frame`, `useEntrance`, `TabIn`, `Changed` or `memoByValue`, which the intents view uses.
- `ipc.js` `freeflight:list` → `freeSessions.js` (`listFreeSessions`, `readTitles`, `writeTitle`, `lastTurnFree`), `teamActivity`/platform (`listMergedPulls`), `tokenTotals`, `journalBackfill.js` (`backfillSources`, `createBackfill`, `opencodeSource`).
- `freeSessions.js` → `fileWrite.js` (`writeAtomic`), `journal.js` (`JOURNAL_DIR`), `git.js` (`commitsBetween`), `teamActivity.js` (`matchPull`), `shared/turnKind.js` (`classifyTurns`).
- `journalBackfill.js` → `contextSize.js` (`insideDir`), `journal.js`, `opencodeDb.js`.
- `shared/turnKind.js` imports nothing.
- There is no cycle.

Blast radius for US-1509:
- Likely changed: `FreeFlightView.jsx` (rebuilt), `ProjectView.jsx` (mounting), `App.jsx` (arm figure or strip), `theme.css` (only reuse, no new colours), both locale files.
- Possibly changed: `freeSessions.js`, if rows need read/write marks or per-turn data. `ipc.js`, if the list caches pulls and commits.
- Tests: `tests/renderer/FreeFlightView.test.jsx`, `tests/main/freeSessions.test.js`, `tests/e2e/freeFlight.spec.js`, `i18nKeys.test.js`, `noNativeTitle.test.jsx`.
- Impact: medium, mostly the renderer.

## US-0807 Focused Dependency Path

`ResumeButton.jsx` → `TerminalContext`/`window.bridge` → `ipc.js` `intents:unpark` → `intentPark.js` (service delegated by main); `projectService.js` uses `parkedFromAudit` to project parked state into intent rows. `ResumeButton.jsx` → `shared/harnesses.js` resolves the AI-DLC command for the selected terminal harness. These are focused wiring findings; `TerminalContext` and `intentPark.js` are referenced but were outside the scan's deep-read paths.

## External Integrations

| Integration | Direction | Module |
|---|---|---|
| AI-DLC project files (`aidlc/…`) | read; watched | Project Service, Watcher, Agent Progress Loader |
| AI-DLC memory files | marked-block and Guard Policy writes after a diff | Cost Rules Service, AI-DLC Config Writer |
| Feature docs (`docs/FEATURES.md`, `docs/features/`, `docs/releases/`) | read; watched; marker and plan writes; editor saves | Features Loader, Releases Service, File Editor Service, IPC Router (watch) |
| The whole project tree | watched (not read) for Astrometrics; git-ignored paths left out | Watcher (`watchProjectFiles`), Pulse Hub |
| opencode's stored timeline | read every 10 s | `readOpencodeActivityRecords` (in `ipc.js` imports), Opencode Activity Mapper |
| git (local) | reads; planning commits, worktrees, rebases, fast-forwards; `check-ignore` per observed change | Git Reader, Planning Sync, File Editor Service (`ls-files`), Watcher |
| git remote `origin` | fetch; planning push to `main` or the docs branch | Planning Sync |
| GitHub via `gh` | branch protection, pull request create and squash-merge | Planning Sync; Updater (fallback) |
| GitHub, GitLab, Bitbucket | read pull requests and comments | Team Activity, `platforms/` |
| Agent harness hooks | a file channel in userData | Agent Channel, Dialog Hook Script, Agent Adapters, Agent Event Store |
| App data (`userData/`) | `settings.json`, `planning/*.json`, planning worktrees, `free-flight/*.json` (journal index) | Settings Store, Planning Record, Planning Sync, Free Sessions Reader |
| Session journal and titles (`.thadeus/journal/`, `.thadeus/sessions.json`) | read; titles written | Free Sessions Reader, Transcript Backfill |
| Claude Code transcripts (`~/.claude/projects/<root>/`) and opencode's database | read | Transcript Backfill |

## EPIC-14 Blast Radius (read at `90031e2`)

| File | Likely change | Dependents and tests |
|---|---|---|
| `src/main/projectService.js` | `detectProject` finds `.specify/` too and gives the framework; AI-DLC readers unchanged | `ipc.js`, `agentProgress.js`; `projectService.test.js` |
| new `src/main/speckit*.js`, `src/main/parsers/speckit*.js` | feature list, `tasks.md`, flow from files, `extensions.yml`, the active feature | new tests, fixtures under `tests/fixtures/` |
| `src/main/watcher.js` | a watch for `specs/` and `.specify/`; `watchForAidlc` also wakes on `.specify/` | `ipc.js`; `watcher.test.js` |
| `src/main/ipc.js` | `project:open` branches on the framework; new Spec Kit channels; questions, `agents:*` and `tokens:readings` answer for Spec Kit; the framework file read and written | `ipc.test.js` |
| `src/main/settings.js` | per-machine settings stay; the repo-kept framework is a separate file (US-1408) | `settings.test.js` |
| `src/main/setup.js`, `src/main/tools.js` | `specify init` preview and run; a `specify` tool id | `setup.test.js` |
| `src/main/tokenReadings.js`, `tokenHistory.js` | a reading source for a Spec Kit feature (no AI-DLC ledger there) and a project-wide bucket | `tokenReadings.test.js`, `tokenHistory.test.js` |
| `src/main/menu.js` | the framework in the menu state instead of `isAidlc` | `menu.test.js` |
| `src/preload/index.js` | new members, one line each | none |
| `src/shared/harnesses.js` | a Spec Kit command family per harness; maybe Spec Kit markers for opencode | `harness.test.js`; `fileWrite.js` (engine-owned dirs come from the markers) |
| `src/renderer/App.jsx`, `ProjectView.jsx` | the framework instead of `isAidlc`; one view table; the Spec Kit arm blocks and views; the first-open choice and the switch | `AppShell.test.jsx`, `ProjectView.test.jsx` |
| `src/renderer/ResumeButton.jsx`, `TerminalPanel.jsx` | commands from the framework's family | `ResumeButton.test.jsx`, `TerminalPanel.test.jsx` |
| `src/renderer/ProjectSettingsView.jsx`, `SetupAidlc.jsx` | a framework section and switch; Spec Kit setup beside it | `ProjectSettingsView.test.jsx`, `SetupAidlc.test.jsx` |
| `src/shared/locales/{sv,en}.json` | new keys | `i18nKeys.test.js` |

Unchanged: the hook channel, Agent Adapters, the Agent Event Store, the agent dialog, the pty, Terminal Control, the editor (except that `.claude/` stays engine-owned), git, and the Features view.

Impact: high. Every layer is touched, but the existing AI-DLC path can stay as it is behind the new value.

## US-0608 Blast Radius (kept from `39a3dbf`, not re-verified)

| File | Likely change | Dependents and tests |
|---|---|---|
| `src/main/planningRecord.js` | new kinds (file content with base hash, or edit kinds); a per-project queue | `planningSync.js`, `ipc.js`; `planningRecord.test.js` |
| `src/main/planningSync.js` | apply and commit the new kinds; story-owned or not; grouping window; keep both versions on conflict | `ipc.js`; `planningSync.test.js` (real git, bare origin) |
| `src/main/ipc.js` | record from `file:write` and the docs watcher; push the status after every cycle; richer status | `ipc.test.js` |
| `src/main/releases.js` | maybe a single-pass write of epic and overview so a conflict leaves nothing half-written | `releases.test.js`, `releasesPlan.test.js` |
| `src/main/fileWrite.js` | likely none | `fileWrite.test.js` |
| `src/renderer/FeaturesView.jsx`, `useFeatures.js` | a visible waiting list; a lock that waits for its own result; ignore stale reloads; lock `ReleasePicker` | `FeaturesView.test.jsx`, `useFeatures.test.jsx` |
| `src/preload/index.js` | a status subscription, if pushed | `preload` tests, if any |
| `src/shared/locales/{sv,en}.json` | new `features.planning.*` keys | `i18nKeys.test.js` |
| `package.json`, `.github/workflows/release.yml` | an end-to-end dev dependency and a `verify` step (build, xvfb) | CI |

Impact: high. Main, renderer, CI and a new kind of test are involved, and planning runs git in the person's checkout.

## US-0030 Blast Radius (kept from `0ebb196`, not re-verified)

`src/shared/agentActivity.js`, `src/main/agentEvents.js`, `src/main/agentAdapters.js`, `src/renderer/AgentProgress.jsx`, both locale files. Impact: medium.

## US-0210 Blast Radius (kept, not re-verified)

`modelChoice.js`, `settings.js`, `ipc.js`, `preload/index.js`, `ProjectSettingsView.jsx` (+ `App.jsx`), a new LCARS dialog, `ConfigView.jsx` and both locale files. Impact: medium.

## Licences

All runtime dependencies are permissively licensed. `scripts/third-party-licenses.mjs` generates `build/THIRD_PARTY_LICENSES.txt` at build time (US-1101). The vendored pretty-events code carries its MIT licence in `src/renderer/pulse/vendor/LICENSE`.

## US-1412 focused scan addendum

### Focused renderer dependencies

```mermaid
flowchart LR
  App[App.jsx] --> PV[ProjectView.jsx]
  PV --> Shell[SpeckitShell.jsx]
  Shell --> Progress[SpeckitProgress.jsx]
  Shell --> Features[SpeckitFeatures.jsx]
  Features --> Detail[SpeckitFeatureDetail.jsx]
  Features --> Reader[ArtifactReader.FileView]
  Detail --> LCARS[Lcars.jsx]
  PV --> IntentList[IntentList.jsx]
  PV --> IntentDetail[IntentDetail.jsx]
  PV --> FreeFlight[FreeFlightView.jsx]
  IntentList --> LCARS
  IntentDetail --> LCARS
  FreeFlight --> LCARS
```

Text fallback: App mounts ProjectView; Spec Kit routes to the shell, which composes progress and features. Features compose selected detail and the existing file reader. Intent and FreeFlight views provide layout references through shared LCARS primitives.

### External boundaries

- `window.bridge` supplies feature data, project-scoped change notifications, agent-progress data/events and artifact reads.
- React and `react-i18next` provide rendering and translated text.
- `theme.css` supplies common layout and LCARS styles.

No circular dependency was observed in the focused renderer path. Main/preload and package dependency graphs were not re-audited; broader dependency findings remain in the durable CodeKB.
