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
- `ipc.js` depends on every service: the Project Service, the Features Loader, Planning Sync and the Planning Record, the File Editor Service (`file:read`, `file:write`), the Releases Service, the Git Reader, Team Activity, the Watcher, the Settings Store, Model Choice, the AI-DLC config reader and writer, the Agent Progress Loader, the Agent Event Store, the Pulse Hub and the Opencode Activity Mapper.
- `planningSync.js` uses the Planning Record, the Releases Service, the Features Loader (fingerprints and fresh hashes), the Git Reader (`currentBranch`, `listReleaseTags`, `originUrl`, `pushRef`, `worktreeAdd`, `worktreeRemove`), the Exec Runner and `openRoot` from Project Access. `gh` arrives through `ctx.gh` (`runGh` in `ipc.js`).
- `planningRecord.js` and `releases.js` write through `fileWrite.js` (`writeAtomic`, `writeFileSafe`); `releases.js` also writes new plan files with `{flag: 'wx'}` and deletes with `fs.unlink`.
- `parsers/releases.js` is pure and is imported by `releases.js`, `features.js`, `settings.js` and the renderer (`FeaturesView.jsx`).
- `opencodeActivity.js` imports only `pulsePaths` from `pulse.js`; `pulse.js` imports only `node:path`. `teamActivity.js` imports `projectAccess.js`, `parsers/audit.js`, `parsers/auditCost.js` and `intentsDir` from `projectService.js`.
- There is no cycle.

## Internal Dependencies (renderer)

### US-1412 Spec Kit overview dependency path

`ProjectView.jsx` imports and mounts `SpeckitShell` for the Spec Kit `specs` view. `SpeckitShell` composes `Lcars.jsx` `Frame`, `SpeckitProgress` and `SpeckitFeatures`. Progress uses `window.bridge.getAgentProgress`, `agentEvents.onChanged` and `onSpeckitChanged`; the features view uses `speckitFeatures` and `onSpeckitChanged`, and composes `SpeckitQuickCommands`, `SpeckitFeatureDetail`, `SpeckitArchive` and `ArtifactReader.FileView`. `SpeckitFeatureDetail` uses `Lcars.jsx` `Changed`/`stagger` and `shared/speckitCommands.js`. The side-by-side reference path is `ProjectView` → `IntentList` + `IntentDetail` → LCARS drawer/frame primitives; Free flight likewise builds on those primitives. This focused scan does not claim a complete current dependency graph for the uninspected main-process APIs.

- `App.jsx` → `ProjectView`, `AgentDialog`, `LatestMessageStrip`, `SettingsView`, the dialogs.
- `ProjectView` → `useProject`, `useFeatures`, `IntentList`, `IntentDetail`, `FreeFlightView`, `TerminalPanel`, `FeaturesView`, `ConfigView`, `ProjectSettingsView`, `CostRulesSection`, `PlansView`, `CostPanel`, `VelocityView`, `RefreshPanel`, `MachinesView`, `EditorPanel`.
- `FeaturesView` → `parsers/releases.js` (`buildReleases`, `canDelete`, `newReleaseError`, `nextVersions`, `releaseOf`, `releaseOptions`), `StatusBadge`, `Tooltip`, and `window.bridge` directly for the release writes and the planning status.
- `IntentDetail` → `Pipeline`, `Timeline`, `BoltDag`, `ArtifactReader`, `CostTab`, `VelocityView`, `StoryComments`, `ResumeButton`, `TokenView`, `TokenDetail` → `AgentProgress`.
- `Lcars.jsx` → `Tooltip.jsx` → `tooltipPlacement.js`.
- `PulseView.jsx` → `Lcars.jsx` (`DiagonalFrame`, `Pill`, `useEntrance`), `Tooltip.jsx`, `editor/EditorContext.jsx` (`useEditor`), `pulse/scene.js`, `pulse/vendor/components/ring.js` (`createRing`), `pulse/vendor/core/random.js`, `shared/harnesses.js` (`HARNESSES`), and `window.bridge.pulse`.
- `pulse/scene.js` → `pulse/vendor/` (`callouts.js`, `exhaust.js` `eventAngle`, `scene/layout.js` `layoutSectors`, `core/math.js`, `components/canvas.js`, `core/random.js`). No React and no bridge.

## US-0428 Astrometrics Dependency Path (read at `eaa7f031`)

Hook events and the 10 s opencode poll reach the Agent Event Store, whose `onTouch`/`onActivity` feed `wirePulse` → Pulse Hub; `watchProjectFiles` (chokidar plus `git check-ignore`) feeds `hub.fileChange`. The hub pushes `pulse:changed` through the project's `sender` to `window.bridge.pulse.onChanged` → `PulseView` → `scene.js`. `scripts/perf.mjs` cuts this path in main: it replaces `pulse:list` and sends its own `pulse:changed`, so the hub, the store and the observer are not on the measured path.

## US-1509 Free Flight Dependency Path (read at `6ea7890`, current source re-checked at `2895d6b`)

- `FreeFlightView.jsx` → `Lcars.jsx` (`ListDrawer`, `stagger`, `Frame`, `DiagonalFrame`), `Tooltip.jsx`, `format.js` (`formatUsd`), `AgentHooksPreview.jsx` (`harnessLabel`), `editor/EditorContext.jsx` (`useEditor`), `shared/i18n.js` (`locale`), `window.bridge.freeFlight` (seven members), `window.bridge.agentActivity` (`list`, `onChanged`).
- `ipc.js` `freeflight:list` → `freeSessions.js` (`listFreeSessions`, `readTitles`, `writeTitle`, `readJournals`, `readReadings`, `turnContext`, `cachedTurns`, `freeShareByWeek`), `teamActivity`/platform (`listMergedPulls`), `tokenTotals`, `journalBackfill.js` (`backfillSources`, `createBackfill`, `opencodeSource`, the `backfills` map), `promotions.js` (`readPromotions`, `markPending`, `resolvePromotions`, `orderFrameworks`, `foundFrameworks`).
- `freeSessions.js` → `fileWrite.js` (`writeAtomic`), `journal.js` (`JOURNAL_DIR`), `git.js` (`commitsBetween`, `committedFiles`), `teamActivity.js` (`matchPull`), `shared/turnKind.js` (`classifyTurns`, `subOf`).
- `journalBackfill.js` → `contextSize.js` (`insideDir`), `journal.js`, `opencodeDb.js`.
- `shared/turnKind.js` imports nothing.
- There is no cycle.

## US-0807 Focused Dependency Path

`ResumeButton.jsx` → `TerminalContext`/`window.bridge` → `ipc.js` `intents:unpark` → `intentPark.js`; `projectService.js` uses `parkedFromAudit` to project parked state into intent rows. `ResumeButton.jsx` → `shared/harnesses.js` resolves the AI-DLC command for the selected terminal harness. `TerminalContext` and `intentPark.js` are referenced but were outside that scan's deep-read paths.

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
| App data (`userData/`) | `settings.json`, `planning/*.json`, planning worktrees, `free-flight/*.json` (journal index and promotions) | Settings Store, Planning Record, Planning Sync, Free Sessions Reader |
| Session journal and titles (`.thadeus/journal/`, `.thadeus/sessions.json`) | read; journal and titles written | Journal Writer, Free Sessions Reader, Transcript Backfill |
| Token log (`.thadeus/tokens/*.json`) | read for per-turn and per-session cost | Free Sessions Reader, Free Share Rules |
| Claude Code transcripts (`~/.claude/projects/<root>/`) and opencode's database | read | Transcript Backfill |

## EPIC-14 Blast Radius (read at `90031e2`)

| File | Likely change | Dependents and tests |
|---|---|---|
| `src/main/projectService.js` | `detectProject` finds `.specify/` too and gives the framework; AI-DLC readers unchanged | `ipc.js`, `agentProgress.js`; `projectService.test.js` |
| new `src/main/speckit*.js`, `src/main/parsers/speckit*.js` | feature list, `tasks.md`, flow from files, `extensions.yml`, the active feature | new tests, fixtures under `tests/fixtures/` |
| `src/main/watcher.js` | a watch for `specs/` and `.specify/`; `watchForAidlc` also wakes on `.specify/` | `ipc.js`; `watcher.test.js` |
| `src/main/ipc.js` | `project:open` branches on the framework; new Spec Kit channels; questions, `agents:*` and `tokens:readings` answer for Spec Kit | `ipc.test.js` |
| `src/main/settings.js` | per-machine settings stay; the repo-kept framework is a separate file (US-1408) | `settings.test.js` |
| `src/main/setup.js`, `src/main/tools.js` | `specify init` preview and run; a `specify` tool id (already present since US-1405) | `setup.test.js` |
| `src/main/tokenReadings.js`, `tokenHistory.js` | a reading source for a Spec Kit feature and a project-wide bucket | `tokenReadings.test.js`, `tokenHistory.test.js` |
| `src/main/menu.js` | the framework in the menu state instead of `isAidlc` | `menu.test.js` |
| `src/preload/index.js` | new members, one line each | none |
| `src/shared/harnesses.js` | a Spec Kit command family per harness; maybe Spec Kit markers for opencode | `harness.test.js`; `fileWrite.js` |
| `src/renderer/App.jsx`, `ProjectView.jsx` | the framework instead of `isAidlc`; one view table; the Spec Kit arm blocks and views | `AppShell.test.jsx`, `ProjectView.test.jsx` |
| `src/renderer/ResumeButton.jsx`, `TerminalPanel.jsx` | commands from the framework's family | `ResumeButton.test.jsx`, `TerminalPanel.test.jsx` |
| `src/renderer/ProjectSettingsView.jsx`, `SetupAidlc.jsx` | a framework section and switch; Spec Kit setup beside it | `ProjectSettingsView.test.jsx`, `SetupAidlc.test.jsx` |
| `src/shared/locales/{sv,en}.json` | new keys | `i18nKeys.test.js` |

Unchanged: the hook channel, Agent Adapters, the Agent Event Store, the agent dialog, the pty, Terminal Control, the editor (except that `.claude/` stays engine-owned), git, the Features view. Impact: high; every layer is touched, but the AI-DLC path can stay behind the new value.

## US-0608 Blast Radius (kept from `39a3dbf`, not re-verified)

| File | Likely change | Dependents and tests |
|---|---|---|
| `src/main/planningRecord.js` | new kinds; a per-project queue | `planningSync.js`, `ipc.js`; `planningRecord.test.js` |
| `src/main/planningSync.js` | apply and commit the new kinds; grouping window; keep both versions on conflict | `ipc.js`; `planningSync.test.js` (real git, bare origin) |
| `src/main/ipc.js` | record from `file:write` and the docs watcher; push the status after every cycle | `ipc.test.js` |
| `src/main/releases.js` | maybe a single-pass write of epic and overview | `releases.test.js`, `releasesPlan.test.js` |
| `src/main/fileWrite.js` | likely none | `fileWrite.test.js` |
| `src/renderer/FeaturesView.jsx`, `useFeatures.js` | a visible waiting list; a lock that waits for its own result; ignore stale reloads | `FeaturesView.test.jsx`, `useFeatures.test.jsx` |
| `src/preload/index.js` | a status subscription, if pushed | preload tests, if any |
| `src/shared/locales/{sv,en}.json` | new `features.planning.*` keys | `i18nKeys.test.js` |
| `package.json`, `.github/workflows/release.yml` | an end-to-end dev dependency and a `verify` step | CI |

Impact: high. Main, renderer, CI and a new kind of test.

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

Text fallback: App mounts ProjectView; Spec Kit routes to the shell, which composes progress and features. Features compose selected detail and the existing file reader. Intent and Free flight views provide layout references through shared LCARS primitives.

### External boundaries

- `window.bridge` supplies feature data, project-scoped change notifications, agent-progress data/events and artifact reads.
- React and `react-i18next` provide rendering and translated text.
- `theme.css` supplies common layout and LCARS styles.

No circular dependency was observed in the focused renderer path. Main/preload and package dependency graphs were not re-audited.

## US-1510 focused scan addendum

### Free flight filtering dependency path (read at `2895d6b`)

```mermaid
flowchart TD
  FV[FreeFlightView.jsx] -->|list, share, frameworks, rename, timeline, promote| IPC[ipc.js freeFlightHandlers]
  FV -.->|onChanged| PUSH[freeflight:changed]
  IPC --> FS[freeSessions.js]
  IPC --> PR[promotions.js]
  IPC --> JB[journalBackfill.js]
  IPC --> TA2[teamActivity / platforms]
  FS --> JW[journal.js]
  FS --> TK[shared/turnKind.js]
  FS --> GIT[git.js]
  FS --> FW[fileWrite.js]
  IPC --> FSR[shared/freeShare.js]
  IPC --> SP[parsers/journalSpans.js]
  SP --> JW
  JB --> JW
  JB --> ODB[opencodeDb.js]
  TK --> TR[tokenReadings / .thadeus/tokens]
```

Text fallback: the view asks main for the list, the weekly share, the frameworks, a rename, a timeline and a promotion. Main's `freeFlightHandlers` reads journals through `freeSessions.js`, which depends on the Journal Writer for file layout, `turnKind.js` for classification, `git.js` for commit ranges and `fileWrite.js` for titles. `promotions.js` and `journalBackfill.js` are reached only from `ipc.js`; `parsers/journalSpans.js` and `shared/freeShare.js` are pure and shared. No cycle.

Dependency facts worth naming for US-1510:
- The all-free exclusion lives entirely inside `freeSessions.js` (`listFreeSessions`, one `turns.every`) and is reached by both `freeflight:list` and, indirectly, the weekly share — a second consumer of the same session set. Changing the qualification rule therefore changes the share too, not only the list.
- `parsers/journalSpans.js` is the only place that turns journal lines into span marks for the timeline; it imports `journal.js` for nothing but the field names.
- `shared/freeShare.js` is pure and takes turns plus cost readings; it has no knowledge of turn kinds, so a qualification change must not be smuggled in there.
- `shared/turnKind.js` imports nothing and is the only module that may decide a kind. A new "incidental" notion does not belong there (it is per-turn classification, not per-session aggregate), but the aggregate must consume its output.

### US-1510 Blast Radius

| File | Likely change | Dependents and tests |
|---|---|---|
| `src/main/freeSessions.js` | the `turns.every(...)` exclusion becomes a qualification test; possibly new index fields | `ipc.js`, `freeShare`; `freeSessions.test.js` (`:111-139`), `freeShare.test.js` |
| `src/main/journal.js` | only if a new per-turn field must be journaled and kept through `FIELDS`/`compactLine` | `freeSessions`, `journalSpans`, `auditTurns`; `journal.test.js` |
| `src/main/ipc.js` | if a new payload field must be added to `freeflight:list` | `preload/index.js`; `ipc.test.js` |
| `src/renderer/FreeFlightView.jsx` | if the rule lands as a visible state (a badge, a filter, an empty-state reason) | `FreeFlightView.test.jsx`, `tests/e2e/freeFlight.spec.js` |
| `src/shared/locales/{sv,en}.json` | new `freeFlight.*` keys | `i18nKeys.test.js` |

Unchanged by any likely shape: `journalBackfill.js`, `promotions.js`, `parsers/journalSpans.js`, `shared/freeShare.js`, `shared/turnKind.js`, `freeShareCache.js`, the Activity and Cost views (they read the journal directly, not this list — see `architecture.md`).

Impact: medium-low and concentrated in one module plus its tests; the risk is the shared weekly share reader, which consumes the same session set.

## v0.4.9 focused scan addendum (read at `7bc7bd5`)

### Free flight path
`agentAdapters` (tool start, `pulsePaths`) → `journal.record` → `.thadeus/journal/*.jsonl` ← `journalBackfill` (rebuilt) → `freeSessions.readJournals` → `turnKind.classifyTurns` (+ `auditTurns`) → `freeQualification` → `git.commitsBetween` / `changedFiles` → `ipc freeflight:list` → `FreeFlightView` (imports `RenameControl` from `IntentDetail`, `Waterfall`, `Replay`, `AgentTree`).

### Astrometrics path
hook store → `pulse.js` (`agentOf`, `agentName`) → `pulse:list` / `pulse:changed` → `PulseView` → `pulse/scene.js` (+ `pulse/vendor/`).

### Blast radius for v0.4.9
- US-0098: `freeSessions.js`, `turnKind.js`, `freeQualification.js`, `journalBackfill.js`, `agentAdapters.js` (opencode cwd), possibly `freeShareCache.js` (same turn kinds); tests `freeSessions`, `turnKind`, `journalBackfill`, `agentAdapters`, `freeShareCache`. High: list, weekly share and token buckets all read the same kinds.
- US-0099: `FreeFlightView.jsx`, `IntentList.jsx` (export the row), `IntentDetail.jsx` (detail shell), the token views' cost input; `tests/renderer/FreeFlightView.test.jsx`, e2e. Medium.
- US-0100: `PulseView.jsx`, `pulse/scene.js`, `pulse.js` (agent name), `theme.css` (legend); new e2e spec. Medium.
