# Component Inventory

One heading per component; the heading text is the component's name in the Scope of Analysis block. Paths are repo-relative. The external packages are in `dependencies.md`.

The `6ea7890` run (US-1509, Free flight) read these components: FreeFlightView, IntentList, IntentDetail, LCARS Primitives, ProjectView, App Shell (the arm only), Theme Stylesheet (the layout, drawer, row, Free flight and terminal rules), Free Sessions Reader, Transcript Backfill, Turn Classifier and IPC Router (the `freeflight:*` part only). The gap table "Free flight vs the intents list" is at the end of the renderer section. The `eaa7f031` run (US-0428, Astrometrics) read these components: Pulse Hub, Opencode Activity Mapper, Team Activity, PulseView, Pulse Scene and Perf Runner. The `90031e2` run (EPIC-14) re-read these components: Project Service, Project Access, Watcher, Settings Store, IPC Router (the project, cost, token, agents, setup, settings and pty parts), Preload Bridge, Setup Helper, Harness Detection, Token Readings, Token History, Questions Parser, Agent Progress Loader, Audit Parser, Intents Merger, State Parser, Pipeline Merger, Units Status, App Shell (the arm and view routing), ProjectView, ResumeButton, useProject, Terminal Control and Harness Table. The `39a3dbf` run (US-0608) read the planning components. The other entries are from earlier scans (`721e051`, `f46cb71`, `bbfb4c0`, `2b5d6a4`, `0ebb196`, `6ec3546`), or were only listed, which is marked.

## Main process (`src/main/`)

### Main Entry
- `src/main/index.js`: the app lifecycle, single instance, `windowOptions()` (sandbox, contextIsolation), the navigation block, the close guard, the update check and shutdown. `THADEUS_PERF_HIDDEN=1` (set by the Perf Runner) keeps the window hidden and unfocused (`:41`, `:81`).

### IPC Router
- `src/main/ipc.js` (1379 lines at `90031e2`): the invoke handlers in one table (`:748-1353`), wrapped by `registerIpc` (log, then rethrow).
- `project:open` (`:759-775`): `openRoot`, `detectProject`, `detectHarnesses` in the background, then `watchSpace` when `isAidlc`, else `watchForSetup` (`:337-355`, sends `project:detected`), plus the features, config and `.git/HEAD` watchers and the hooks status.
- Per-project state in `projects`: root, space, watchers, sender, `intentChangedAt`, `harnesses`, `models`, `modelOptions`, pending previews and `questions`.
- `watchSpace` starts `watchIntents`. Its `onChange` sets `intentChangedAt`, sends `project:changed` and calls `refreshQuestions` (with a `startedWith` baseline).
- `syncFeaturesWatch` (`:308`) watches the overview, the epic folders and the plans folder, and sends `features:changed` only. It restarts itself when the watched set changes.
- Planning (`:540-603`):
  - `planningCtx` takes the root, `userData`, `featuresPath` and `planningBranch` from main's settings, plus `runGh` and `net.isOnline`.
  - `appBusy` is true while a question waits or an AI-DLC write happened in the last 5 min.
  - `planning = createScheduler({run, idle, intervalMs})`. `run` returns `{}` when the docs are hidden or delivery is `continuous`, and sends `features:changed` only when the cycle re-applied or pushed.
  - `planningAction` runs `planAction`, sends `features:changed` and calls `planning.kick` without awaiting it.
  - `planningStatus` reads the record's `actions.length` and the last in-memory cycle result.
  - `registerIpc` starts a 60 s `tick` over every open project.
- `file:read` / `file:write` (`:1007-1009`) go straight to `readForEdit` / `writeFileSafe`; nothing is recorded.
- Agent progress (`0ebb196`): `agents:progress`, `agentActivity:list`, the `agent:activity` push.
- Free flight (read at `6ea7890`): `freeflight:list` (`:757-776`) reads the pulls, `tokenTotals` and the titles, then calls `listFreeSessions` with the turn context and the backfill errors, and returns `{sessions, sources}`. `freeflight:rename` (`:777`) calls `writeTitle`. `startBackfill` (`:692-706`) runs one backfill per open project and pushes `freeflight:changed`. A free turn's end credits `free-<harness>-<sessionId>` (`:633-647`).
- Astrometrics wiring (skimmed at `eaa7f031`): `createPulseHub` with `watchProjectFiles` (polling on Linux) and a push to the project's sender (`:650-660`); `wirePulse` on the Agent Event Store (`:661`); `pulseHub.setActive` and a 10 s `refreshOpencodeActivity` interval on project open (`:1220-1224`), both stopped on close (`:1233-1235`); `pulse:list` (`:1532`).

### Pulse Hub
- `src/main/pulse.js` (266 lines, US-0418, US-0420, US-0426, US-0427; read at `eaa7f031`).
  - `createPulseStore()`: `touches` (15 min, at most `TOUCH_LIMIT = 5000`), `files` (a Map in touch order, faded after 10 min), `known` agents and `working` agents. `add` filters every touch and walks every file per call; `snapshot(at)` copies the recent touches, counts touches per agent with one reduce per agent, and groups files by folder past `GROUP_LIMIT = 200`.
  - `createPulseHub({watch, push, intervalMs = 2000, now})`: one store per project, a single batch timer for all dirty projects, `touch`, `setAgents`, `setActive` (file observer), `fileChange` (write-tool hold and shell credit), `list`, `drop`, `close`.
  - `wirePulse({events, hub, rootOf})`: `onTouch` → `touch` (start or end), `onActivity` → `setAgents` (live, non-idle rows) and `setActive`.
  - `pulsePaths(tool, input, cwd, root)`: the files a tool call touches (Read/Write/Edit/MultiEdit, opencode `patch`, Grep/Glob/List, a best guess from shell words), project-relative, at most 20. Pure.
  - Performance notes: `code-quality-assessment.md`, "Astrometrics Performance Notes".

### Opencode Activity Mapper
- `src/main/opencodeActivity.js` (80 lines, US-0058, US-0061; read at `eaa7f031`): `opencodeActivityEvents(records, projectRoot)` maps opencode's stored sessions, messages (opencode 2 keeps tool calls in `content`) and parts to `agentStart`, `prompt`, `stop`, `toolStart` and `toolEnd` events with `pulsePaths`. Pure; parses JSON strings safely. Called on every 10 s refresh over the whole stored timeline; the Agent Event Store keeps only what is new.

### Free Sessions Reader
- `src/main/freeSessions.js` (325 lines; US-1503, US-0081, US-1504, US-1507, US-1508; read at `6ea7890`).
  - `readJournals(root, {indexDir})`: every `.thadeus/journal/<harness>-<sessionId>.jsonl`, read four at a time. Only the bytes after the cached offset are read. Each file becomes a summary: per turn its first, asking and last lines with only the `RULE_FIELDS`; `files` (every `path`, reads included); first and last `HEAD`; `branch`; `startMs`; `rebuilt`. The cache is per root, in memory, and saved as `<userData>/free-flight/<sha1(root)>.json` (version 2).
  - `listFreeSessions`: `classifyTurns` per session, keeping only all-free sessions; `commitsBetween` per session; `matchPull` by `US-` ids; the cost from `costs['free-<key>'].usd`. Shape in `api-documentation.md` section 11.
  - `readTitles` / `writeTitle`: `.thadeus/sessions.json` (`writeAtomic`, no lock).
  - `lastTurnFree`: used at turn end for the token bucket.
  - `compactLine`.

### Transcript Backfill
- `src/main/journalBackfill.js` (413 lines, US-1504; read lines 1-153 and the exports at `6ea7890`): `transcriptDirOf`, `listTranscripts`, `linesOfTranscript` (Claude Code transcript to journal lines `prompt`/`stop`/`toolStart`/`toolEnd`/`agentStart`/`agentEnd`, each `rebuilt: true`, identifiers only), `planBackfill`, `journalKind`, `rebuildSession`, `createBackfill`, `linesOfOpencodeSession`, `opencodeSource`, `backfillSources`. Rebuilt lines carry no `path` and no `git`, so a rebuilt session shows no files, branch or commits.

### Project Service
- `src/main/projectService.js` (433 lines at `90031e2`): every AI-DLC reader in one module. `detectProject` (`:49-58`; only `aidlc/spaces/` with a space counts), `listSpaces`, `loadIntentList` (cached per root and space), `summarizeIntent`, `inProgress(intent)`, `loadAuditEvents`, `workingAgents`, `inflightCount`, `loadHandoffInputs`, `loadPendingQuestions`, `loadCost`, `loadCrossMachineCost`, `loadVelocity`, `loadIntentDetail` (`PHASE_DIRS` for the artifacts); `LEDGER_PATH`, `INFLIGHT_PATH`, `intentsDir`, `assertName`. Nothing in it is framework-neutral except `assertName`.

### Project Access
- `src/main/projectAccess.js`: root-confined reads (`openRoot`, `resolveInRoot`, `readText` as UTF-8, `readJsonSafe`, `listDir`, `newestMtime`, `exists`). No write calls.

### Watcher
- `src/main/watcher.js`: `watchIntents` (the intents folder, the ledger, `.thadeus/usage`, the worktree Unit plans; 300 ms, max 800 ms), `watchFiles` (named files and the `.md` files directly in named folders; 300 ms, max 800 ms), `watchOpenFiles` and `watchForAidlc` (`:219-238`, calls `onFound` once, when a folder appears under `aidlc/spaces/`; nothing else is let through). `watchFiles` and `watchFilesIn` work for any path set, and a Spec Kit watcher can reuse them.
- `watchProjectFiles(root, onChange, onError, {usePolling})` (skimmed at `eaa7f031`, `:134-160`): the Astrometrics observer. chokidar over the whole root, skipping `.git`, `node_modules` and the paths `git ls-files -oi --exclude-standard --directory` listed at start; every later change runs `git check-ignore -q` before `onChange({path, kind})`. Polling at 1 s on Linux.

### Audit Parser
- `src/main/parsers/audit.js`: the shards as events with stable keys; `mergeAudits`, `categoryOf`. Pure.

### State Parser
- `src/main/parsers/state.js`: the `aidlc-state.md` sections and stage checkboxes. Pure.

### Runtime Graph Parser
- `src/main/parsers/runtimeGraph.js`: the stages and the Bolt DAG. Pure. The source file is git-ignored.

### Pipeline Merger
- `src/main/parsers/pipeline.js`: state and graph merged per stage; the counts skip `[S]` stages.

### Intents Merger
- `src/main/parsers/intents.js`: `mergeIntents(index, diskDirs, activeDirName)`. Pure.

### Units Status
- `src/main/parsers/units.js`: `pending`/`running`/`done` per Unit.

### Ledger Parser
- `src/main/parsers/ledger.js`: `summarizeLedger`, `agentModels`, `compareModels`, `agentName`, `costOf`. Pure.

### Audit Cost Parser
- `src/main/parsers/auditCost.js` (US-0209): `stageRollups`, `shardCosts`, `shardName`, `mergeIntentCosts`, `addTree`. Pure.

### Agent Progress Parser
- `src/main/parsers/agentProgress.js` (US-0507): `progressRows(events, {running, nowMs})`, `planSteps(text)`, `severityCounts(record)`. It imports `workingAgents` from `projectService.js`.

### Agent Progress Loader
- `src/main/agentProgress.js` (US-0507): `loadAgentProgress(root, space, dirName, {exec, nowMs})` reads the Unit's or the stage's plan and the last commit subject, and the review records. It starts with `assertName(space)` and `assertName(dirName)`, so a project without a space throws.

### Velocity Parser
- `src/main/parsers/velocity.js` (US-0303, listed only): `intentMetrics`, `storyMetrics`, `projectMetrics`, `parseMarkerHistory`.

### Features Parser
- `src/main/parsers/features.js`: `parseOverview`, `parseEpic`, `statusOf`, `epicStatusOf`, `storyIdsIn`, `isValidFeaturesPath`. Pure; never throws.

### Releases Parser
- `src/main/parsers/releases.js` (253 lines). Pure; no Node imports, so the renderer uses it too.
  - `releaseOf(text)` gives `{planned, released}`.
  - `setReleaseMarker(text, storyId, version|null)` changes the head line and the segments that name that story alone; a bad version throws.
  - `buildReleases(epics, tags, plans)`, `releaseOptions`, `nextVersions`, `newReleaseError`, `canDelete`.
  - `planHeading`, `isHeadingOnly`, `addPlanRows`, `removePlanRows`.
  - `PLANNING_BRANCH_DEFAULT` (`docs/planning`), `isValidBranchName`.
  - `DELIVERY`, `lifecycleTag`, `ruleStatus`.

### Questions Parser
- `src/main/questions.js` (199 lines): `pendingQuestions(events, {project, intent})` from AI-DLC's audit events (`DECISION_RECORDED`, `STAGE_AWAITING_APPROVAL`, `QUESTION_ASKED` open them; answers, gates and stage events close them), `parseOptions`, `auditEvent` (an audit question as a dialog event), `auditContext`. Pure. Every input is an AI-DLC audit event.

### Notifications
- `src/main/notify.js`: system notifications for agent events and audit questions, decided once per event id through Alert Plan.

### PTY Manager
- `src/main/pty.js`: lazy `node-pty`; agent or shell sessions per project.

### Exec Runner
- `src/main/exec.js`: `runFixed(file, args, {cwd, timeout = 10 s, exec, env, maxBuffer})` uses execFile with no shell and the login shell's PATH. `exec` is injectable for tests.

### Tools Registry
- `src/main/tools.js`: `TOOL_IDS` (aidlc, claude, opencode, gh, shell), saved paths, PATH lookup, `toolPath`, `probeTool`.

### Harness Detection
- `src/main/harness.js` (60 lines): `detectHarnesses(root, {exec})` gives `{id, label, selectable, installed, cli}` per table entry. `installed` comes from the markers (dirs, files, a JSON file that mentions `aidlc`), and `cli` from `<cli> --version`. It never rejects. The opencode markers are AI-DLC's own files, so a Spec Kit project on opencode reads as not installed.

### Settings Store
- `src/main/settings.js`: the app's `settings.json` in userData. `sanitize` keeps known keys only; per-root `projectSettings` go through `sanitizeProject` (capped at 200 projects). It also exports `PLANNING_BRANCH_DEFAULT`, `PLANNING_PUSH_DEFAULT` and `settingsNow()`. Writes are queued.
  - The project keys (`:90-109`): `featureDocs`, `featuresPath`, `harness`, `harnessTabs`, `delivery`, `modelProfiles`, `planningBranch`, `ratesPath`, `handoff`. An invalid value is left out, so the default applies.
  - `setProjectSettings` (`:198-236`) throws for a bad value and merges `modelProfiles` and `handoff` per key. The key is the real root path, so another clone is another project.

### Setup Helper
- `src/main/setup.js` (154 lines): `getSetupInfo(root, {harness, exec})` gives the git state, the other harness folders, `aidlc --version` and a `config --harness <id> --dry-run` preview with its counts (`parsePreview`), plus the plugins. `runSetup(root, choices, info)` refuses without a clean preview for that harness and runs fixed steps one by one: `git init -b main` when needed, `aidlc --project-dir <root> config --harness <id> --yes`, then plugins and a preset. One run per root at a time. It is the pattern for `specify init` (US-1405).

### AI-DLC Config Reader
- `src/main/aidlcConfig.js` (skimmed): read-only `aidlc config <section> --show --json --harness <h>`, `checkHarness`, `CONFIG_WATCH_PATHS`.

### AI-DLC Config Writer
- `src/main/aidlcWrite.js`: tier 1 `buildCommand` with `--yes`/`--dry-run`; tier 2 `guardLockDiff`, `previewGuardLock`, `applyGuardLock`.

### AI-DLC Update Check
- `src/main/aidlcUpdate.js`: `update --check` and the project `config --dry-run` plan.

### Plans Service
- `src/main/plans.js`: own and stock plans, stages, save, edit, delete, recompile.

### Cost Rules Service
- `src/main/costRules.js` (US-0212, listed only): the marked block in `project.md` and the phase files.

### Model Choice
- `src/main/modelChoice.js` (US-0904): `modelOptions`, `buildModelCommand`, `previewModelChange`, `applyModelChange`, `checkDrift`, `estimateCost`.

### Model Config Reader
- `src/main/models.js`: `getConfiguredModels(root)`, Claude-only, never throws.

### Git Reader
- `src/main/git.js` (skimmed at `39a3dbf`): fixed git with `safeArg`: status, fetch, remote changes, `show`, conflicts, `listReleaseTags`, `lastCommitSubject`, `originUrl`, `behindCount`, `changedFiles`, `predictConflicts`, `remoteStoryBranches`, the epic history. For planning it adds `currentBranch` (`symbolic-ref --short HEAD`, null when detached), `worktreeAdd` (on a branch, new with `-b … --no-track` at a base, or `--detach`), `worktreeRemove --force` and `pushRef`.

### Updater
- `src/main/updater.js`: the GitHub release check, asset pick and checksum, install, relaunch.

### File Editor Service
- `src/main/fileWrite.js` (138 lines, US-1001):
  - `readForEdit(root, rel)` gives `{content, mtimeMs, hash, size, readOnly: null|engine|binary|tooLarge}`.
  - `writeFileSafe(root, rel, content, {expectMtime, expectHash})`:
    - refuses a path that is engine-owned, out of the root or not a file;
    - skips the hash only when the mtime matches and a hash is given;
    - a mismatch returns `{conflict: true, disk}`;
    - the write is atomic, and it keeps the file mode.
  - `writeAtomic(abs, bytes, {mode, expect})` writes a temp file in the same folder, then renames it (no fsync). The planning record uses it too.
  - `isEngineOwned`, `listTree` (`git ls-files`, else a walk), `TREE_SKIP`, `MAX_EDIT_BYTES` (2 MiB).
  - It knows nothing of the feature docs: a save to them is not recorded or committed.

### Features Loader
- `src/main/features.js` (skimmed at `39a3dbf`): `loadFeatures(root, overviewRel)` gives `{available, overviewPath, overviewText, overviewHash, intro, epics[{…row, file, parsed, hash}], plans[{version, file, hash, headingOnly}], warnings}`, with sha256 hashes of the UTF-8 text. Also `plansDir` (`<overview dir>/releases`), `featureWatchPaths` (the overview, the epic folders, the plans folder) and `loadStoryLinks`.

### Releases Service
- `src/main/releases.js` (162 lines):
  - `setStoryRelease(root, overviewRel, {storyId, version, epicHash, overviewHash})`:
    - throws for a bad id, an unknown story or a released story;
    - writes the epic, then the overview, each only if its text changes, each hash-checked (`{conflict: rel}`);
    - then adds the story's row to the new release's plan file (created with `wx` when missing) and removes it from the old release's plan file, both hash-checked against their fresh read.
    - It is two or more writes, not one transaction (ponytail).
  - `createRelease(root, overviewRel, version, tags)` checks with `newReleaseError` and writes `# Release plan vX.Y.Z` with `wx`.
  - `deleteRelease(root, overviewRel, {version, hash}, tags)`: only when `canDelete`; a changed hash returns `{conflict}`; the hash is checked and the file unlinked in two steps.
  - `readRuleStatus(root, space, delivery)`.

### Planning Record
- `src/main/planningRecord.js` (69 lines, US-0607 FR1.1, FR1.2):
  - `KINDS = ['setRelease', 'createRelease', 'deleteRelease']`; `recordFile(userData, root)` = `<userData>/planning/<sha1(root)>.json`.
  - `readRecord` gives `{protectedMain?, actions}`; invalid actions are dropped, and a missing or unreadable file is empty.
  - `addAction` (validates, `state: 'pending'`), `markCommitted`, `removeActions`, `setProtectedMain`.
  - All go through `update()`, one promise queue for every project in the process, written with `writeAtomic`.

### Planning Sync
- `src/main/planningSync.js` (416 lines, US-0606, US-0607). Constants: `BRANCH = 'dash/planning'`, `MAIN = 'main'`, git timeout 30 s.
  - `applyAction(root, action, {featuresPath, tags, hashes})` runs one operation; it is idempotent and gives `{changed}` (by the docs' hash fingerprint) or `{conflict}`. For `setRelease` the first story uses the given hashes; later stories read fresh ones.
  - `commitActions`:
    - picks the target (`targetOf`) and checks whether the checkout is on it (`currentBranch === target`);
    - in place, it applies the actions with the renderer's hashes, then `commitIn` commits every changed file under the three doc paths;
    - otherwise it applies and commits in `withWorktree` (`<userData>/planning/wt-<sha1[:12]>`, removed in `finally`) on `planningSpec` (the existing `dash/planning`, else a new branch at `origin/<target>`, `origin/main`, the local target or `main`). With no actions and not in place, nothing happens.
  - `serial(root, fn)` keeps one operation at a time per root, in this process only.
  - `planAction(ctx, action, hashes)` records, then commits. A throw or a conflict removes the action; a refused commit keeps it as `pending`; success marks it `committed`.
  - `reapplyLost` / `reapplyStep` apply every recorded action again (skipping failures), then mark them all committed.
  - `runCycle(ctx)` re-applies, then runs `pushStep`:
    - no origin gives `noRemote`; nothing ahead gives `{}`; offline gives an error;
    - it fetches, and learns protection with `gh api` once;
    - `pushAll` rebases each source in a worktree and pushes `HEAD:<target>`, then fast-forwards a checked-out target;
    - a "protected branch" refusal retargets the docs branch and tries again;
    - after a push it removes the committed actions and deletes `dash/planning`, and on the docs branch runs `openPull` (`gh pr create`, `gh pr merge --squash`, else `prOffer`).
  - `createScheduler({run, idle, intervalMs, now})` gives `{status, pushNow, kick, tick}`. A throw becomes `{error: {kind: 'git'}}`, and only the last result per key is kept.

### Team Activity
- `src/main/teamActivity.js` (222 lines, US-1201, US-1203; read at `eaa7f031`) and `src/main/platforms/` (listed only): `machinesOf` and `loadMachines` (machines per intent from the audit shard names, one shard read at a time), `possibleCollisions`, `matchPull`, `openQuestions` and `loadOpenQuestions`, `storyComments` (the pull request, what needs you, review threads), `collisions` (shared files between open pull requests). Pure except the two loaders. Not part of Astrometrics despite the name.

### Usage Snapshot
- `src/main/usageSnapshot.js` (listed only): this machine's cost snapshot in `.thadeus/usage/` (US-0209).

### Token Readings
- `src/main/tokenReadings.js` (78 lines): `readingOf(intentCost, now)` from a ledger summary entry, `addReading` (30 s gap, at most 2000), `readReadings`, `recordReading(root, dirName, reading)` into `.thadeus/tokens/<dirName>.json` with `writeAtomic` after `resolveInRoot` (a `.thadeus` link out of the root is refused). Only `project:cost` calls the writer.

### Token History
- `src/main/tokenHistory.js` (155 lines, US-0215): `loadTokenHistory`. Recorded readings win. Otherwise it rebuilds from the Claude Code transcripts the ledger names for `intent:<uuid>`, read only under `~/.claude/projects`, counting calls inside the audit's stage windows (`stageWindows`, `wallClockMs`). The rebuild is cached in memory and never written. Both inputs (ledger, audit) are AI-DLC's.

### App Menu
- `src/main/menu.js`: the menu template, `menu:command`, menu state.

### Main i18n
- `src/main/i18n.js`: the main process language.

### Agent Channel
- `src/main/agentChannel.js`: per-session folders in userData; event files in, answer files out.

### Agent Event Store
- `src/main/agentEvents.js` (569 lines at `6ec3546`; US-0506, US-0213, US-0214, US-0030): open agent events per project, the state machine, answers, the session signals and the activity rows (`KIND_ACTIVITY`, `feedActivity`, 250 ms push, 30 s idle push).
  - `move` (`:146-157`) is the one transition and deletes only on `ended` (3 s later for `KEPT` = `session`, `terminal`, `typed`); `list` (`:133-137`) returns every state, sorted by `byPager`. `OPEN` = `shown`, `timedOut`. `addHandoff` (`:493-520`) keeps one handoff per session. Settled pages in the list: see `code-quality-assessment.md`, US-0031 notes.
  - It also emits `onTouch` and `onActivity`, which feed the Pulse Hub (`wirePulse`).

### Agent Adapters
- `src/main/agentAdapters.js`: Claude Code and opencode hook payloads to events and back. Pure. Activity keeps only `IDENT`-shaped values.

### Agent Permissions
- `src/main/agentPermissions.js`: permission prompts and Allow-always rules.

### Agent Replies
- `src/main/agentReplies.js`: the agent reply lifecycle.

### Agent IPC
- `src/main/agentIpc.js`: renderer-facing agent handlers and listeners.

### Agent Hooks Installer
- `src/main/agentHooks.js` (864 lines): status, preview and apply for the app's hook files. `KINDS` and `ACTIVITY_KINDS`.

### Agent Timing Log
- `src/main/agentTiming.js`: the development timing log.

## Preload

### Preload Bridge
- `src/preload/index.js` (188 lines at `90031e2`): `window.bridge` with named members only (see `api-documentation.md` section 1). It is one `call(channel)` or `subscribe(channel)` per member, so a new channel is one line here.
  - Feature docs: `loadFeatures`, `getStoryLinks`, `setStoryRelease`, `createRelease`, `deleteRelease`, `getPlanningStatus`, `pushPlanning`, `getLifecycleRuleStatus` (lines 85-95) and `onFeaturesChanged` (line 138).
  - Editor: `readFileForEdit`, `writeFile`, `watchOpenFiles`, `onFileChanged` (lines 34-38).
  - Astrometrics: `pulse: { list: call('pulse:list'), onChanged: subscribe('pulse:changed') }` (line 132 at `eaa7f031`).
  - There is no planning-status subscription.

## Shared (`src/shared/`)

### Agent Activity Model
- `src/shared/agentActivity.js` (US-0214): `reduceActivity`, `activityRows`. Pure; no agent text by construction.

### Turn Classifier
- `src/shared/turnKind.js` (99 lines, US-1502, US-1508; read at `6ea7890`): `TURN_RULES = ['command', 'audit', 'shard', 'carry', 'session', 'free']` and `classifyTurns(lines, {sessionId, activeIntent, activeFeature, auditTurns, shardIntent})`, which gives `[{turn, kind: aidlc|speckit|free, ref, rule}]`, the first matching rule per turn. Pure; used by main and by the turn tooltip keys `turnKind.rule.*`.

### Harness Table
- `src/shared/harnesses.js` (112 lines): six harnesses with markers, CLI, `commands` and `perAgentModels`; only `claude` and `opencode` are `selectable` and have `commands: {aidlc: '/aidlc'}`. Helpers: `selectableHarness`, `setupHarness`, `defaultSetupHarness`, `resolveHarness`, `scopesDir`, `harnessCommand(entry, suffix)` (only `commands.aidlc`). The marker dirs also feed `fileWrite.js`'s engine-owned list.

### Shared i18n
- `src/shared/i18n.js`: one i18next instance per process with ICU, `sv`/`en`, `t`, `locale`.

### Config Tables
- `src/shared/configTables.js`: fixed tables for settings, guards, the lock and models.

### Cost Rules Table
- `src/shared/costRules.js` (US-0212, listed only).

### App Name Module
- `src/shared/appName.js`: the app name in every form.

### Plan Name Rule
- `src/shared/planName.js`: `validPlanName()`.

### Agent Text Sanitizer
- `src/shared/agentText.js`: the one sanitizer for agent text.

### Agent Order
- `src/shared/agentOrder.js`: `byPager`, rank question/permission 0, reply 1, handoff 2, then `arrivedAtMs`, `tabId`, `seq` (`:6-10`).

### Alert Plan
- `src/shared/alertPlan.js`: one alert decision per kind and setting.

### Locale Files
- `src/shared/locales/sv.json`, `en.json`: every UI text, nested by view. Planning keys are under `features.planning.*` (`title`, `pending`, `reapplied`, `noRemote`, `prOffer`, `pushNow`, `error.{offline,conflict,push,commit,git}`) and `features.release.*`. Astrometrics keys are under `pulse.*`.

## Renderer (`src/renderer/`)

### Spec Kit Feature Overview
- `SpeckitFeatures.jsx`: loads and refreshes the feature collection, preserves selection while a folder exists, otherwise selects the active feature; lists non-archived features by default with an archived filter; reports visible feature count to the arm; renders version/read errors, quick commands, and selected detail.

### Spec Kit Feature Detail
- `SpeckitFeatureDetail.jsx`: displays six derived workflow steps, task completion count and grouped task rows (read-only checkbox inputs), then read-only file links. For the active feature it shows the next command; other features get an active-feature note. Archive actions are supplied by the list parent.

### Spec Kit Shell
- `SpeckitShell.jsx`: labelled project region in a generic `Frame`; current order is title, `SpeckitProgress`, `SpeckitFeatures`. This makes agent progress the first content block but leaves features as the main area.

### Spec Kit Progress
- `SpeckitProgress.jsx`: fetches agent progress on mount and matching agent-event/Spec-Kit pushes; renders waiting question and active feature readouts with source labels, or an empty/error state. There is no polling.

### US-1412 renderer comparison
- The Spec Kit layout has feature navigation plus selected detail, with a full task list and file links in the detail. It has no summary/progress visualization across features in the overview component itself.
- AI-DLC uses the shared `ListDrawer` and `IntentDetail` (`DiagonalFrame`, readouts, tabs). FreeFlight uses the same drawer/detail composition and section tabs. Spec Kit is a distinct shell and grid rather than that shared list/detail frame pattern.
- Focused test files: `tests/renderer/SpeckitFeatures.test.jsx`, `SpeckitShell.test.jsx`, `ProjectView.test.jsx`, and `FreeFlightView.test.jsx`. Existing tests cover current structure and behavior; they do not establish an approved future design.

### US-0807 Focused Components

- **Project Service** (`src/main/projectService.js`): `summarizeIntent` derives `parked`, `parkedStage`, and `parkedAt` through `parkedFromAudit`; intent-list rows expose them to the UI.
- **IPC Router** (`src/main/ipc.js`): `intents:park` and `intents:unpark` delegate to `intentPark.js`; after either operation the park status is refreshed and the renderer list is notified.
- **ResumeButton** (`src/renderer/ResumeButton.jsx`): builds a stage-aware parked label, blocks while the agent is busy/asking/running, unparks before sending, and uses the active terminal harness's AI-DLC command.
- **AgentDialog** (`src/renderer/AgentDialog.jsx`): pages agent hook and audit events, with harness labels for hook events; not the intent-resume controller.
- **Harness Table** (`src/shared/harnesses.js`): maps Claude Code and opencode to `/aidlc`; other configured harness entries have no AI-DLC command. `harnessCommand` returns null without one.

### PulseView
- `src/renderer/PulseView.jsx` (607 lines, US-0418 to US-0427; read at `eaa7f031`): the Astrometrics view inside an LCARS `DiagonalFrame`.
  - Data: `pulse.list` once, then `pulse.onChanged` replaces `snap`; `focusOptions` and `focusedSnap` (intent or free-session focus) are memos over the snapshot; `scene = buildScene(focusedSnap)`; `readouts()` runs on every render.
  - Stage fit: a ResizeObserver on the stage, the scrolling parent and the terminal panel, a `MutationObserver` on the whole document (subtree), and `window.resize`; it sets the stage height and the `short` layout.
  - Draw loop (`:280-342`): keyed on `[scene, themes, geo, dpr]`; rebuilds the ring texture only when the size or sectors change (cross-fade from the old one), eases the layout, then a `requestAnimationFrame` loop capped at 30 fps (`FRAME_MS = 33`) that stops when `isSettled`, pauses while hidden, and is woken through `wakeRef` by a pointer change. Reduced motion draws one still frame per change.
  - Pointer: hover (`hitTest` on each move, `setHover` with a new object), drag to tilt (±25°) or pan, wheel and keys to zoom (0.5 to 4), click opens a file in the editor, double-click resets the tilt. A screen-reader line repeats the callout.
  - HUD arm: harness legend and fifteen one-minute bars (`Bars`, an SVG).

### Pulse Scene
- `src/renderer/pulse/scene.js` (2146 lines, US-0418 to US-0427; read at `eaa7f031`) with the vendored `pulse/vendor/` (pretty-events, MIT; `ring.js` texture via an offscreen canvas, `callouts.js`, `layout.js`, `random.js`).
  - Scene: `buildScene(snapshot, {name})` gives words per agent, folder sectors (`layoutSectors`), files with angles, one bundle per touch (sorted), `lastByFile`, `lastByLink` and a flash list.
  - Frame: `drawFrame(ctx, scene, ring, geo, themes, now, opts)` draws, in order, brackets, scope, ring (with cross-fade), marks, the ring pulse, file names, link bolts (with build-ups), spheres, asteroids, soft flashes and the hover callout; it returns the placed spheres with `frame = {scene, at, busy}`.
  - State across frames: the last frame's spheres (fade, size ease, float, slot), `SEEN`/`SHOWN` (strike clock per touch), `RING_CACHE` (tilted ring picture), `FITTED` (sphere name fits, cap 256), `netCache` (sphere wireframes, never pruned), `MEASURERS`.
  - Helpers exported for the view and tests: `isSettled`, `hitTest`, `isOnRing`, `readouts`, `fitRing`, `clampTilt`, `clampZoom`, `clampPan`, `zoomAt`, `easeLayout`, `sceneAngles`, `ringKey`, `lcarsTheme` and the pure geometry and effect functions.
  - Caps: `FLASH_CAP = 8` bolts a frame, `NAMES = 24` file names, `STRIKE_GAP_MS = 120`, every flicker at most 3 Hz, alpha at most 0.8.

### Renderer Bootstrap
- `main.jsx`, `index.html`: fonts, theme, the language before the first render, the CSP.

### App Shell
- `App.jsx` (772 lines): project tabs, the left arm, settings, menu commands, dialogs.
  - Tabs hold `{projectId, root, name, detection}`, and `project:detected` replaces `detection`.
  - `ui[projectId]` holds `{view, configSection, featuresTab, teamSection}`; `meta[projectId]` holds `{showFeatures, intentCount, harness, delivery, busy, lastIntentChangeAt}`, reported by ProjectView.
  - The arm at `6ea7890` (`App.jsx:62-90`, `:656-735`): `ArmBlock` wraps `Block` (`selected` = current, `figure`, `strip`); `ArmSubtabs` is the indented sub-block group (`.arm-subtabs`, `size="sub"`, alternating `mid`/`dark` tones), used by Features, Configuration and GitHub. The default-view block carries the count `figure` (`liveCount`) and a `live` strip while an agent works. The Free flight block (`:702-705`, `arm-freeflight`) is a plain block with no figure, no strip and no sub-blocks; when Free flight is the default view (a project with "Neither"), it is the first block with the label `app.freeflight` and no count.
  - The arm (`:398-403`, `:588-665`, as read at `90031e2`): `offered` = features (docs), config, editor always; plans, cost, velocity, github only `isAidlc`. The first block is "Intents", or "Set up" when not AI-DLC. Configuration hides `AIDLC_SECTIONS` outside AI-DLC. The menu state carries `isAidlc`. Agent dialog wiring (`:222-298`): `receiveAgentEvents` opens the dialog on a fresh open event, `dialogEvents`/`popupEvents` feed it, `hasNewQuestion` closes it.

### ProjectView
- `ProjectView.jsx` (521 lines): one `TerminalProvider` per project, with `useProject` (inside `AidlcProject`) and `useFeatures`; the `view === '<id>'` branches.
  - `AidlcProject` (`:69-165`) holds the intents, cost, velocity and github views; otherwise `SetupAidlc` shows in the same place (`:413-427`).
  - It repeats App's `offered` table (`:360`) and handles the terminal menu commands (`answer`, `handoff`, `type`, `restart`, show).
  - It resolves the agent harness and restarts the agent tab when `isAidlc` turns true (`SetupDone`).
  - `ConfigView` and `AddHarnessDialog` only show in AI-DLC.
  - At `6ea7890` it is 709 lines. The intents view is `.project-mode` (kept mounted, hidden for `features`, `config`, `editor`, `pulse` and `freeflight`, `:531`) → `AidlcProject` → `.project-body` → `aside.intents-col` (`IntentList`) plus `section.content` (`IntentDetail`, else `<Frame><p class="muted">intents.pick</p></Frame>`) (`:180-238`). `FreeFlightView` mounts directly in `.project-main` when `view === 'freeflight'` (`:562`), so it remounts on every switch. Below the main area: `LatestMessageStrip` (not on `pulse`), then `TerminalPanel` (grid area `term`).

### TerminalContext
- `TerminalContext.jsx`: the tab registry, `type`, `sequence`, `restart`, `anyBusy`, `answer`, `state`.

### TerminalPanel
- `TerminalPanel.jsx`: xterm sessions bound to ptys, the tab bar, quick commands.

### Terminal Control
- `terminalControl.js` (115 lines): the activity signal (`createActivity`, idle after `quietMs`), `waitFor`, `runSequence` (wait for idle, write, wait up to 3 s for the echo), `sendHandoff`, `shellQuote`, `dropText`. Pure. Framework-neutral.

### Picker Reader
- `picker.js`: reads Claude Code's picker from the screen rows. Pure.

### AgentDialog
- `AgentDialog.jsx` (775 lines): the LCARS modal pager for questions, permissions, replies and the handoff page. Stays mounted while closed; the shown page is `pageId`, else `lastIndex` (`:559-565`); "+n nya" counts ids not seen when the page first showed (`:593-595`); `settled` (`:646`) marks a hook page that is no longer open.

### ReplyPage
- `ReplyPage.jsx`: the reply page, sanitised Markdown.

### LatestMessageStrip
- `LatestMessageStrip.jsx`: the newest agent reply line per project.

### AgentHooks UI
- `AgentHooksStrip.jsx`, `AgentHooksSection.jsx`, `AgentHooksPreview.jsx`; `useAgentHooks`.

### ResumeButton
- `ResumeButton.jsx` (92 lines): resumes an in-flight intent through the idle agent tab. The command is `harnessCommand(terminal.harness)`. It waits while any agent tab works or asks, a live session runs the active intent, or the audit was written in the last 10 minutes (`ELSEWHERE_MS`). It types `/aidlc` without Enter, or submits `/aidlc intent <dir>` first for another intent.

### IntentList
- `IntentList.jsx`: intents with search, filters, sort, cost and step dots.
- Structure at `6ea7890` (394 lines). This is the reference Free flight must match:
  - `ListDrawer viewId="intents" title count live controls={sort select} className="intent-drawer"`;
  - inside it, `div.intent-list` holds, in order: `children` (the space select, the stale banner), `div.filters` (search `input[type=search]`, `select.lcars-select` for status and scope), `SelectBar` (`Pill`s), `ul.intent-rows[role=listbox]`, and the empty text `p.muted` (`intent-list-empty`).
  - Each row is `li.lcars-e-rise` with `stagger(n)`, wrapped in a `Tooltip` (hover the date; focus all tips) around `button.intent-row.status-<status>[.is-selected][role=option]`. Inside:
    - `span.intent-row-top`: `span.intent-slug`, `span.intent-badge` (active), `ParkedMark` (`span.intent-parked`), `RowCost` (`span.intent-cost`, "–" plus `cost.noEntry`);
    - `span.intent-row-meta`: plan · `Changed` status on the left, `span.intent-steps` with `Dots small` and done/executed on the right;
    - optional `span.intent-row-flags` with `.tag-warn` and `.tag-error`;
    - for the selected row only, `ResumeButton` under the button.
  - Rows are memoised (`memoByValue`). Sorting is `sortIntents` (date with open work first, cost, name). Filtering is `filterIntents`.

### IntentDetail
- `IntentDetail.jsx`: the header, progress, request text, `TABS` and the readout column.
- Structure at `6ea7890` (537 lines). This is the reference for the Free flight detail:
  - `article.intent-detail[.is-entering]`, using `useEntrance('intent:<dir>')`.
  - `DiagonalFrame` with these props:
    - `className="intent-df"`, `title` = slug, `sub` = plan, `tag` = dir name;
    - `corner` with a label and a value (stages done/executed), and a `footer`;
    - `readouts` from `headReadouts`: blocks `{k, v, tone: steel|deep, strip: live|quiet}` for Cost, Model, Mode and Directive;
    - `arm` = live `TokenView`, or an "Activity" `Block`.
  - The body, in order:
    - `header.intent-head`: `.intent-head-main` with `.lcars-chips` (`span.lcars-chip`, `lcars-chip--active` buttons, `lcars-chip--warn`), and `.intent-head-actions` (`RenameControl`: a quiet `Pill` that opens `form.intent-rename` with `label.field` > `input.lcars-input`, then `Pill` Save and quiet `Pill` Cancel; Archive; Plan change; Park and Resume);
    - `.intent-progress` with `Dots`;
    - the request text and the warning banners;
    - `.detail-tabs[role=tablist]`, one `Block as=button role=tab` tile per tab (`selected`, `strip="live"`, `tone`, `index`, `className="lcars-tile"`);
    - `TabIn` with `.detail-body`.

### Pipeline
- `Pipeline.jsx`: phases and stage cards.

### Timeline
- `Timeline.jsx`: the virtualised audit timeline.

### BoltDag
- `BoltDag.jsx`: the SVG Unit DAG.

### StoryComments
- `StoryComments.jsx` (US-1201): the intent's comments tab.

### ArtifactReader
- `ArtifactReader.jsx`: the artifact tree and `FileContent`.

### CostPanel
- `CostPanel.jsx`: the project cost view.

### CostTab
- `CostTab.jsx`: intent cost tables.

### VelocityView
- `VelocityView.jsx` (US-0303, listed only).

### TokenView
- `TokenView.jsx`: live token meters.

### TokenDetail
- `TokenDetail.jsx` (US-0208, US-0507, US-0215): `@visx` charts plus Agent progress.

### AgentProgress
- `AgentProgress.jsx` (US-0507, US-0214): hook rows or audit rows (`fromHooks`, line 183).

### Token Charts
- `tokenFlow.js`, `tokenChart.js`. Pure.

### RefreshPanel
- `RefreshPanel.jsx`: Refresh from GitHub, with `CollisionPanel`.

### CollisionPanel
- `CollisionPanel.jsx` (US-1201).

### MachinesView
- `MachinesView.jsx` (US-1201).

### Workflow Busy Rule
- `workflowBusy.js`: `isWorkflowRunning`.

### AidlcUpdate
- `AidlcUpdate.jsx`: the AI-DLC update rows in Settings › Tools.

### SetupAidlc
- `SetupAidlc.jsx`: AI-DLC setup and add harness.

### ProjectSettingsView
- `ProjectSettingsView.jsx` (282 lines at `2b5d6a4`): `PROJECT_SECTIONS`, `DocsSection`, `AgentSection`, `useSectionSave`; `confirmHarnessSwitch` uses `window.confirm`.

### SettingsView
- `SettingsView.jsx`: the app settings tabs; exports `Section` and `RadioBlocks`.

### ConfigView
- `ConfigView.jsx`: AI-DLC configuration per installed harness, working agents, models. It reloads on `config:changed`.

### ConfigEdit
- `ConfigEdit.jsx` (skimmed): `ChangePanel`, `ActiveEditor`, `DefaultsEditor`, `GuardSwitches`, `GuardLock`, `ModelPicker`.

### CostRulesSection
- `CostRulesSection.jsx` (US-0212, listed only).

### PlansView
- `PlansView.jsx`: plans, stages, save, edit, delete.

### FeaturesView
- `FeaturesView.jsx` (758 lines): epics, stories, filters, `StatusBadge`, `StoryDetail` and the Releases tab.
  - `ReleasePicker` (`:110-165`, in a story's detail) sends `{storyId, version, epicHash, overviewHash}` from the current `features`. It has only its own `busy` flag: once it answers, a second pick can go out with the same, now old, hashes.
  - `ReleasesView` (`:294-421`):
    - New release, Add story, Remove and Delete;
    - `write()` locks while `sentWith === features`, so the lock lifts on any new `features` object;
    - a refusal or failure unlocks at once and shows one sentence (`planningErrorText`, `features.release.conflict`);
    - success stays locked until the next reload (ponytail `:300`).
  - `PlanningSync` (`:215-275`):
    - it calls `getPlanningStatus(projectId, first)` on mount (with `opened` true, so lost actions are re-applied) and on each `features` change;
    - it renders nothing unless `pending > 0`, `reapplied`, `prOffer` or `error`;
    - Push now calls `pushPlanning`.

### Story Filter
- `storyFilter.js`: the shared story filter. Pure.

### Editor
- `editor/`: Monaco editor tabs, the conflict dialog, the file tree. Saves go through `bridge.writeFile` with `{mtimeMs, hash}`.

### UpdateNotice
- `UpdateNotice.jsx`: the app update offer and progress.

### AboutDialog
- `AboutDialog.jsx`: the About panel.

### DocsDialog
- `DocsDialog.jsx`: the project's `docs/README.md`.

### Splash
- `Splash.jsx`: the start-up splash.

### LCARS Primitives
- `Lcars.jsx`, `AuctumMark.jsx`: `Bar`, `Frame`, `Hairlines`, `Dots`, `Readout`; the mark.
- At `6ea7890` (625 lines) the exports are:
  - `BARS`, `elbowRadii`, `Elbow`;
  - `Pill` (actions: `lcars-pill`, with tone `primary`, `quiet`, `alert` or `notice`);
  - `SegBar`, `Hairline`;
  - `Block` (navigation and readout blocks: `lcars-nb`, with `tone`, `size` `sm`/`sub`, `strip` `live`/`alert`/`parked`/`done`/`quiet`, `selected` giving `is-sel`, `figure`, `index`);
  - `ReadoutTable`, `Meter`, `SegMeter`;
  - `SectionHeading` (`lcars-sect`);
  - `ListDrawer` (`lcars-drawer`: the heading with `controls` and the fold toggle, and the folded stack with the count and the live segment; the state is kept per `viewId` by `useFold`);
  - `stagger(n)`, `useEntrance(viewKey)` (puts `.is-entering` on a view root, full motion only), `useChanged`, `Changed`, `TabIn`;
  - `DiagonalFrame` (`lcars-df`: title bar, `sub` segment, `tag`, `corner`, `footer`, arm `readouts` as `lcars-dblk` blocks plus `arm`, body);
  - `RoundFrame`, `Bar`, `Frame` (`lcars-frame`), `Hairlines`;
  - `progressStates`, `dotsLabel`, `Dots`, `Readout`.

### FreeFlightView
- `src/renderer/FreeFlightView.jsx` (225 lines, US-1503, US-1507, US-1504; read at `6ea7890`). Default export `FreeFlightView({projectId})`.
  - Data: `bridge.freeFlight.list` on mount; a reload on `freeFlight.onChanged`, and at most once per `RELOAD_MS = 1000` on `agentActivity.onChanged` for the project. Errors show as `p.refresh-error`.
  - Root: `section.free-flight-view` containing `aside.intents-col` > `ListDrawer viewId="freeflight" className="intent-drawer"` (controls: `span.lcars-sect-meta` with the total), then `section.content` > `SessionDetail`.
  - `SessionRow`: `li.lcars-e-rise` with `stagger(n)` > `button.intent-row[.is-selected][role=option]` > `span.intent-row-top` (`span.intent-slug` holding the title or the start time to the second, `RebuiltBadge` as `span.lcars-chip`, `span.intent-cost`) and `span.intent-row-meta` (one span: date · tool · branch · "n free turns" · first file).
  - `SessionDetail`: `div.free-flight-detail` > `div.setup-actions` (a bare `<input>`, `button.btn` Rename, the badge), an optional `p.refresh-error`, then three `h4.section-title` + `ul.refresh-list` blocks: turns (a `lcars-chip` with the kind, plus `code` ref, with the rule tooltip), files (`button.btn.btn-link` opens the editor), commits (`code` hash, subject, a bare `<a target=_blank>` `#n`).
  - Test ids: `free-flight-view`, `-session`, `-open`, `-total`, `-detail`, `-title-input`, `-rename`, `-turn`, `-file`, `-commit`, `-rebuilt-badge`, `-rebuild-error`, `-source-unavailable`. Locale keys: `freeFlight.*`, `turnKind.rule.*`, `cost.*`.

### Free flight vs the intents list (US-1509 gap table, read at `6ea7890`)

What Free flight should reuse, and what it lacks today. All of it uses existing components, classes and tokens, with no new colours (EPIC-15 "Done").

| Aspect | Intents (reference) | Free flight today | Gap |
|---|---|---|---|
| Mounting | `.project-mode` > `.project-body` (`aside.intents-col` + `section.content`), kept mounted | `section.free-flight-view` straight in `.project-main`, remounted per switch | not the same container, so state is lost and the layout rules differ (`theme.css:866` vs `:1616`) |
| Entrance | `useEntrance` → `.is-entering`; rows `lcars-e-rise` + `stagger` | rows have `lcars-e-rise` + `stagger`, but nothing sets `.is-entering` | the rows never animate in |
| List heading | `ListDrawer` + `controls` = sort `lcars-select`; `live` prop | `ListDrawer` + total text in `controls`; no `live` | no sort, no live segment while a session runs |
| Filters | `div.filters`: search, status, scope | none | no search (title, branch, file), no harness or branch filter |
| Row shape | `button.intent-row.status-*` (row-tab strip via `--row-tab`), `intent-slug`, `intent-badge`, `intent-parked`, `intent-cost`, meta split left/right with `intent-steps` + `Dots small` | `intent-row` with no status class; meta is one joined string; no right-hand readout | no live/done strip, no right-aligned turn count or dots, so rows look flat |
| Row tooltips | `Tooltip` on the row with `focusText` (keyboard parity) | only the cost tooltip | no date or summary on hover or focus |
| Telling rows apart (AC4) | slug | title, else start time; meta has `files[0]` and the turn count | `files[0]` may be a file that was only read (`freeSessions.js:122`); rebuilt sessions have no files |
| Badges | `intent-badge` (filled steel) / `intent-parked` (outline) | "Rebuilt" as `lcars-chip` | use the row badge classes, not a chip |
| Memo | `memoByValue(IntentRow)` | plain component | every reload (up to 1/s) re-renders every row |
| Empty, loading | `p.muted` `intent-list-empty`; the detail shows `Frame` + `intents.pick` | `p.muted` when empty; nothing while loading; an empty `.content` when there is no session | no empty-detail frame, no loading state |
| Detail frame | `DiagonalFrame` (title, sub, tag, corner, footer, readouts, arm) | none: a bare `div.free-flight-detail` | the biggest visual gap |
| Detail head | `lcars-chips`, `RenameControl` (`Pill` → `form.intent-rename`, `lcars-input`) | `setup-actions` + bare `<input>` + `button.btn` | wrong controls for LCARS (pills are actions) |
| Detail sections | `.detail-tabs` `Block` tiles + `TabIn` body; `ReadoutTable` for data | `h4.section-title` + `ul.refresh-list` (borrowed from Refresh) | no tiles, no readout tables |
| Turns | n/a | one "Free" chip per turn (all turns are free) plus the rule tooltip | no information; per-turn time, tools or files are not in the summary |
| Commits link | `StoryComments`: `a.lcars-pill.lcars-pill--quiet` | bare `<a>` | unstyled link |
| Arm | the default block has the count `figure` + `live` strip; `ArmSubtabs` for sections | plain `arm-freeflight` block | no count, no live strip, no sub-blocks |

### Tooltip
- `Tooltip.jsx`, `tooltipPlacement.js` (US-0414). `tests/renderer/noNativeTitle.test.jsx` forbids native `title=`.

### Format Helpers
- `format.js`: status labels, `formatTime`, `formatDuration`, `stageTitle`, cost and token formats.

### Theme Tokens
- `tokens.js`: CSS tokens for xterm.

### useProject
- `useProject.js` (137 lines): per project tab, the intent list, the selected detail, cost, models and `lastIntentChangeAt`. It reloads only what a `project:changed` names, matched on `projectId` and `space`, and highlights new audit keys for 4 s. It is the template for a Spec Kit data hook.

### useFeatures
- `useFeatures.js` (skimmed at `39a3dbf`): settings, features, story links and the lifecycle rule. On `features:changed` it calls `loadDocs()`, which runs `getProjectSettings` and `loadFeatures` and sets both. There is no request id: two reloads in flight can land out of order.

### Feature Docs Prompt
- `featureDocsPrompt.js`: the request typed into the agent tab to create feature docs.

### Theme Stylesheet
- `theme.css`: the LCARS tokens on `:root` and the component styles.
- At `6ea7890` (2375 lines; only the relevant rules were read):
  - The header comment (`:1-30`) holds the US-0417 LCARS rules: containment, gaps (`--gap` 6, `--gap-m` 12, `--gap-l` 18), the bar scale (`--bar-*`), titles, the colour rule (slate structure, steel live, white key value, coral alert, amber focus only), the shape rule (pills are actions, square blocks are navigation, a left strip carries state, no boxed cards) and the entrance.
  - Palette (`:31-58`): `--bg`, `--slate-0..5`, `--steel-deep`, `--steel`, `--steel-mid`, `--steel-text`, `--steel-light`, `--steel-meta`, `--coral`, `--coral-soft`, `--amber`, `--white`, `--text`, `--text-2`, `--muted`, `--on-light`, `--alert`, `--go`, and their alpha forms. Anatomy: `--arm` 150, `--bar` 18.
  - Layout: `.project-main` (grid area `main`, flex column), `.project-mode` (flex 1, `overflow:auto`), `.project-body` (flex row, gap 16), `.content` (flex 1, column). The drawer is `.lcars-drawer` (`--lw` 310, `overflow:hidden`), its content `.lcars-drawer-content` (`overflow:auto`), and the folded stack `.lcars-drawer-*`.
  - Rows (`:953-1034`): `.intent-list`, `.filters`, `.intent-rows`, `.intent-row` (`--row-tab`, `::before` strip, hover `--slate-2`, selected `--steel-deep`, `.status-in-flight`), `.intent-row-top`, `.intent-slug` (19 px), `.intent-badge`, `.intent-parked`, `.intent-cost`, `.intent-row-meta` (12 px uppercase, `--muted`), `.intent-steps`, `.intent-row-flags`.
  - Detail: `.intent-detail`, `.intent-head`, `.detail-tabs`, `.detail-body`. Free flight has only `.free-flight-view` and `.free-flight-view > .content` (`:1616-1617`).
  - Terminal: `.terminal-panel` (grid area `term`, `clamp(180px, 24vh, 240px)` when open), `.terminal-foot` (the quick commands live here), `.lcars-select--bar`, `.terminal-footbar`.

## Build, CI and tests

### Release Workflow
- `.github/workflows/release.yml` (115 lines): on a `v*.*.*` tag and on pull requests into `main`.
  - `verify` (ubuntu-latest): checkout with full history, gitleaks, a tag-equals-`package.json` check (tags only), `npm ci`, `npx vitest run tests/ --coverage` (with `THADEUS_REQUIRE_DASH=1`), `npx eslint .`, `npx prettier --check .`.
  - `build-mac` (`npm run build:mac`, the dmg) and `build-linux` (ubuntu-22.04, `build:linux`, `check-glibc.mjs`) need `verify`.
  - `release` (tags only) writes `SHA256SUMS.txt` and runs `gh release create --generate-notes`.
  - There is no end-to-end job, no built app in `verify`, and no display server (xvfb).

### Perf Runner
- `scripts/perf.mjs` (437 lines, US-0080, US-0427; read at `eaa7f031`) with `scripts/perf-lib.mjs` (not read; `tests/main/perfLib.test.js` covers it): `npm run perf` builds, then launches `out/main/index.js` through Playwright's `_electron` with a temp fixture project (about 120 intents) and stand-in tools, hidden (`THADEUS_PERF_HIDDEN`) and unthrottled, at device scale 2 by default.
  - Full run: startup, memory per arm view, 60 s idle CPU, then the LIGHT Astrometrics scenario; compared with `docs/perf/baseline.md` (exit 1 on a regression).
  - `--only astrometrics-heavy`: the HEAVY scenario alone, with synthetic pointer input, printed per run and as medians.
  - `feedPulse` replaces the `pulse:list` handler in main and pushes synthetic `pulse:changed` snapshots (LIGHT 150 files, 8 agents, 6 active, about 4,000 touches, every 1 s; HEAVY 400 files, 8 active, 4,800 touches, every 250 ms).
  - `measurePulse` times each frame's JS from the first `clearRect` to the microtask after the frame callback, counts rAF ticks, and samples renderer (`Tab`) CPU once a second. Its limits are in `code-quality-assessment.md`.

### Build Scripts
- `scripts/`, `electron.vite.config.mjs`, `vitest.config.mjs`, `eslint.config.mjs`.

### Packaging Config
- `electron-builder.yml`, `package.json`, `build/`.
- `package.json` (re-read at `39a3dbf`): `thadeus` 0.2.9, `main: out/main/index.js`. Scripts: `dev`, `build`, `build:mac`, `build:linux`, `test`, `coverage`, `lint`, `format`, `format:check`, `screenshots`, and `postinstall` (`install-app-deps`, `fix-pty-perms`). No Playwright or other end-to-end dependency. At `eaa7f031` a `perf` script (`electron-vite build && node scripts/perf.mjs`) exists, and Playwright is used by `tests/e2e` and the Perf Runner.

### Dialog Hook Script
- `.thadeus/hooks/dialog.sh` (78 lines): the POSIX sh hook bundled into main with `?raw`. It never parses the payload.

### Test Suite
- `tests/main`, `tests/renderer`, `tests/e2e`, plus `tests/helpers`; see `code-quality-assessment.md`.

### Test Fixtures
- `tests/fixtures/`: agent events, hooks, audit, features, ledger, picker screens, a sample project.

### Project Docs
- `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `LICENSE`, `docs/` (including `docs/perf/baseline.md`).

## US-1412 focused scan addendum

### Spec Kit Feature Overview

`src/renderer/SpeckitFeatures.jsx` loads the feature set, preserves selection while the folder exists, falls back to the active feature, filters archived entries, reports visible feature count, displays errors/version status, and composes selected detail and read-only artifact view.

### Spec Kit Feature Detail

`src/renderer/SpeckitFeatureDetail.jsx` renders six derived workflow steps, completion/skipped counts, task rows grouped by phase/round, the active feature's next command (or an inactive note), archive status/actions, and file links. Task controls are disabled and read-only.

### Spec Kit Shell

`src/renderer/SpeckitShell.jsx` provides the labelled content region and generic LCARS `Frame`. Current child order is heading, progress, then features.

### Spec Kit Progress

`src/renderer/SpeckitProgress.jsx` reads agent progress on mount and matching pushes; its displayed concepts are waiting question and active feature, not aggregate completion across all features.

### ProjectView

`src/renderer/ProjectView.jsx` routes a Spec Kit `specs` view to the shell within the project mode and retains shared terminal/editor/features/configuration surfaces. The framework is selected from detection data.

### FreeFlightView

`src/renderer/FreeFlightView.jsx` is a newer shared-layout reference: `.project-mode > .project-body`, `ListDrawer` session navigator, selected `DiagonalFrame` detail with tabs, and loading/empty states.

### IntentList

`src/renderer/IntentList.jsx` is the AI-DLC list reference: `ListDrawer`, filters/sort, selectable status rows, progress dots, and empty states.

### IntentDetail

`src/renderer/IntentDetail.jsx` is the AI-DLC detail reference: `DiagonalFrame`, readouts and status, followed by selectable `Block` tabs and tab content.

### LCARS Primitives

`src/renderer/Lcars.jsx` exports shared `Frame`, `DiagonalFrame`, `ListDrawer`, `Block`, `Pill`, readout and progress primitives. Tokens and style rules are in `theme.css`.

### App Shell

`src/renderer/App.jsx` owns project tabs, left-arm navigation and framework-derived offered views/counts; it supplies project props to `ProjectView`.

### Theme Stylesheet

`src/renderer/theme.css` contains LCARS tokens, layout rules, Spec Kit feature/detail/progress styles and shared drawer, intent and detail styles. Spec Kit currently uses a custom 260px sidebar grid; intent and FreeFlight use the drawer/content composition.

### Focused tests

- `SpeckitFeatures.test.jsx`: feature selection/refresh, six flow states, tasks, read-only file opening, errors and archive behavior.
- `SpeckitShell.test.jsx`: frame/region and the current progress-before-features ordering.
- `ProjectView.test.jsx`: framework routing and Spec Kit shell visibility.
- `FreeFlightView.test.jsx`: newer LCARS list/detail patterns and behavior.

These names are the component identifiers in this run's scope block. Earlier component inventory prose and findings outside US-1412 remain in the durable CodeKB.
