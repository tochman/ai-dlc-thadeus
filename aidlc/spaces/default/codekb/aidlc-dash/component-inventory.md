# Component Inventory

One heading per component; the heading text is the component's name in the Scope of Analysis block. Paths are repo-relative. The external packages are in `dependencies.md`.

The `2895d6b` run (US-1510, Free flight filtering) read these components: Free Sessions Reader, Transcript Backfill, Turn Classifier, FreeFlightView, Journal Writer, Audit Turns Reader, Journal Span Builder, Free Share Rules, Free Share Cache, Free Flight Tests and IPC Router (the `freeflight:*`, journal and backfill part only). The `6ea7890` run (US-1509, Free flight) read FreeFlightView, IntentList, IntentDetail, LCARS Primitives, ProjectView, App Shell (the arm only), Theme Stylesheet (the layout, drawer, row, Free flight and terminal rules), Free Sessions Reader, Transcript Backfill, Turn Classifier and IPC Router (the `freeflight:*` part). The gap table "Free flight vs the intents list" is at the end of the renderer section. The `eaa7f031` run (US-0428, Astrometrics) read Pulse Hub, Opencode Activity Mapper, Team Activity, PulseView, Pulse Scene and Perf Runner. The `90031e2` run (EPIC-14) re-read the project, cost, token, agents, setup and settings components; the `39a3dbf` run (US-0608) read the planning components. The other entries are from earlier scans (`721e051`, `f46cb71`, `bbfb4c0`, `2b5d6a4`, `0ebb196`, `6ec3546`), or were only listed, which is marked.

## Main process (`src/main/`)

### Main Entry
- `src/main/index.js`: the app lifecycle, single instance, `windowOptions()` (sandbox, contextIsolation), the navigation block, the close guard, the update check and shutdown. `THADEUS_PERF_HIDDEN=1` (set by the Perf Runner) keeps the window hidden and unfocused.

### IPC Router
- `src/main/ipc.js` (roughly 2,400 lines): the invoke handlers in one table, wrapped by `registerIpc` (log, then rethrow).
- `project:open`: `openRoot`, `detectProject`, `detectHarnesses` in the background, then `watchSpace` when `isAidlc`, else `watchForSetup` (which sends `project:detected`), plus the features, config and `.git/HEAD` watchers and the hooks status.
- Per-project state in `projects`: root, space, watchers, sender, `intentChangedAt`, `harnesses`, `models`, `modelOptions`, pending previews, `questions`, and the `backfills` map.
- `watchSpace` starts `watchIntents`; its `onChange` sets `intentChangedAt`, sends `project:changed` and calls `refreshQuestions` (with a `startedWith` baseline). `syncFeaturesWatch` watches the overview, the epic folders and the plans folder and sends `features:changed` only.
- Planning: `planningCtx` takes the root, `userData`, `featuresPath` and `planningBranch` from main's settings plus `runGh` and `net.isOnline`; `appBusy` is true while a question waits or an AI-DLC write happened in the last 5 min; `planning = createScheduler(...)` sends `features:changed` only when a cycle re-applied or pushed; `registerIpc` starts a 60 s `tick` over every open project.
- `file:read` / `file:write` go straight to `readForEdit` / `writeFileSafe`; nothing is recorded.
- Free flight (re-read at `2895d6b`): `freeflight:list` reads, in parallel, the merged pulls (cached once a minute), `tokenTotals`, the titles and the promotions record, then calls `listFreeSessions` with the turn context, the backfill errors, `readingsOf` and `indexDir`, and returns `{sessions, sources}`. `freeflight:rename` → `writeTitle`; `freeflight:timeline` → `freeTimeline` (one session's own file, read outside the list's cache); `freeflight:promote` → `markPending`; `freeflight:frameworks` → `foundFrameworks` + `orderFrameworks`; `freeflight:share` → `freeShare`. `startBackfill` runs one backfill per open project and pushes `freeflight:changed`; `resolvePromoted` does the same when a pending promotion resolves. A free turn's end credits `free-<harness>-<sessionId>`.
- Astrometrics wiring: `createPulseHub` with `watchProjectFiles` and a push to the project's sender; `wirePulse` on the Agent Event Store; `setActive` and a 10 s `refreshOpencodeActivity` interval on project open, both stopped on close; `pulse:list`.

### Pulse Hub
- `src/main/pulse.js` (266 lines, US-0418, US-0420, US-0426, US-0427; read at `eaa7f031`).
  - `createPulseStore()`: `touches` (15 min, at most `TOUCH_LIMIT = 5000`), `files` (a Map in touch order, faded after 10 min), `known` and `working` agents. `add` filters every touch and walks every file per call; `snapshot(at)` copies the recent touches, counts per agent, and groups files by folder past `GROUP_LIMIT = 200`.
  - `createPulseHub({watch, push, intervalMs = 2000, now})`: one store per project, one batch timer for all dirty projects, `touch`, `setAgents`, `setActive`, `fileChange`, `list`, `drop`, `close`.
  - `wirePulse({events, hub, rootOf})`: `onTouch` → `touch`, `onActivity` → `setAgents` and `setActive`.
  - `pulsePaths(tool, input, cwd, root)`: the files a tool call touches, project-relative, at most 20. Pure.

### Opencode Activity Mapper
- `src/main/opencodeActivity.js` (80 lines, US-0058, US-0061): `opencodeActivityEvents(records, projectRoot)` maps opencode's stored sessions, messages and parts to `agentStart`, `prompt`, `stop`, `toolStart` and `toolEnd` with `pulsePaths`. Pure. Called every 10 s over the whole stored timeline; the Agent Event Store keeps only what is new.

### Journal Writer
- `src/main/journal.js` (226 lines; US-1501; read at `2895d6b`): the only writer of `.thadeus/journal/<harness>-<sessionId>.jsonl`.
  - `FIELDS` is the whitelist a hook event may persist: the turn and session identity, `atMs`, the event name, `command`, `shard`, `reason`, `path`, `prompt`, the tool fields, and the git state. Anything else an event carries is dropped before it reaches disk.
  - A turn edge carries `git` (`rev-parse HEAD`, `branch`, `status --porcelain` through `gitTurnState`) and the shard, so a later reader can bind a turn to a commit range without re-reading git.
  - Caps and maintenance: a 5 MB per-file cap and a 90-day prune. The journal is append-only and never rewritten in place.
  - `compactLine` (in the Free Sessions Reader, not here) decides what survives into memory; `journal.js` decides what survives to disk. The two lists are deliberately separate, which is why every reader must be checked when a field is added.

### Free Sessions Reader
- `src/main/freeSessions.js` (480 lines; US-1503, US-0081, US-1504, US-1507, US-1508, US-1509; re-read at `2895d6b`).
  - `readJournals(root, {indexDir})`: every journal file, read a few at a time. Only the bytes after the cached offset are read. Each file becomes a summary: per turn its first, asking and last lines with only `RULE_FIELDS` (`name`, `turn`, `atMs`, `command`, `shard`, `reason`, `prompt`); `files` (every `path`, reads included); `changed`; first and last `HEAD`; `branch`; `startMs`; `rebuilt`. The cache is per root, in memory, and saved as `<userData>/free-flight/<sha1(root)>.json` with `INDEX_VERSION = 3`.
  - `listFreeSessions(root, ctx)`: `classifyTurns` per session, keeping only sessions with turns where **every** kind is `free` (`:429-432`) — the only membership rule in the tree; then `cachedCommits` per session (a per-range `Map`, `COMMITS_CAP = 2000`, `GIT_POOL = 8`); `matchPull` by `US-` ids; `subOfWritten` (an epic file written → `'stories'`); `costOf` from the `free-<key>` bucket; `turnListOf` for per-turn time, prompt and cost; `promotedTo` from the promotions record. Shape in `api-documentation.md` section 11.
  - `readSessionLines(root, key)`: one session's whole file, used by the timeline; a key that is not a journal name throws.
  - `readTitles` / `writeTitle`: `.thadeus/sessions.json` (`writeAtomic`, no lock; 200 characters, trimmed; an empty title removes it).
  - `lastTurnFree` / `lastTurnBucket`: the turn-end token bucket, read through the same cache so a turn end reads only its own bytes and never writes the index.
  - `compactLine`: the in-memory whitelist (`KEPT_FIELDS` plus `git.head`/`git.branch`). It drops `tool` and `toolId`, which the journal still holds on disk.

### Audit Turns Reader
- `src/main/auditTurns.js` (78 lines; US-1502; read at `2895d6b`): turns AI-DLC's audit events into `{atMs, intent, stage, kind}` records per intent, sorted by time, so the classifier can bind a journal turn to an audit turn by its window. Reads only the audit shards, never the journal, and returns `[]` rather than throwing when there is nothing to read. It is the input that makes the `audit` rule work with no `/aidlc` command in the transcript.

### Transcript Backfill
- `src/main/journalBackfill.js` (413 lines, US-1504; read lines 1-153 and the exports): `transcriptDirOf`, `listTranscripts`, `linesOfTranscript` (Claude Code transcript to journal lines, each `rebuilt: true`, identifiers only), `planBackfill`, `journalKind`, `rebuildSession`, `createBackfill`, `linesOfOpencodeSession`, `opencodeSource`, `backfillSources`. Rebuilt lines carry no `path` and no `git`, so a rebuilt session shows no files, branch or commits. It writes the same journal files the hook writes, and pushes `freeflight:changed` through the callback `ipc.js` supplies.

### Journal Span Builder
- `src/main/parsers/journalSpans.js` (165 lines; US-1505; read at `2895d6b`): the pure builder behind `freeflight:timeline`. It takes one session's journal objects and returns the span marks the timeline draws — prompts, tool calls with their start and end, and the gaps between them — plus the counts the view shows. It imports nothing, reads no files and holds no clock; the caller supplies the lines and the session key. Because it reads the raw lines rather than the summary, it can show per-tool detail the list never sees, which is the one place in this area where tool-level data is already surfaced.

### Project Service
- `src/main/projectService.js` (433 lines): every AI-DLC reader in one module. `detectProject` (only `aidlc/spaces/` with a space counts), `listSpaces`, `loadIntentList` (cached per root and space), `summarizeIntent` (with `parked`, `parkedStage`, `parkedAt` from `parkedFromAudit`), `inProgress`, `loadAuditEvents`, `workingAgents`, `inflightCount`, `loadHandoffInputs`, `loadPendingQuestions`, `loadCost`, `loadCrossMachineCost`, `loadVelocity`, `loadIntentDetail`; `LEDGER_PATH`, `INFLIGHT_PATH`, `intentsDir`, `assertName`. Nothing is framework-neutral except `assertName`.

### Project Access
- `src/main/projectAccess.js`: root-confined reads (`openRoot`, `resolveInRoot`, `readText`, `readJsonSafe`, `listDir`, `newestMtime`, `exists`). No write calls.

### Watcher
- `src/main/watcher.js`: `watchIntents` (the intents folder, the ledger, `.thadeus/usage`, the worktree Unit plans; 300 ms, max 800 ms), `watchFiles`, `watchOpenFiles`, `watchForAidlc` (calls `onFound` once, when a folder appears under `aidlc/spaces/`). `watchProjectFiles` is the Astrometrics observer (chokidar, skipping `.git`, `node_modules` and the `git ls-files -oi` set; one `git check-ignore -q` per later change; polling at 1 s on Linux).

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
- `src/main/parsers/agentProgress.js` (US-0507): `progressRows`, `planSteps`, `severityCounts`. It imports `workingAgents` from `projectService.js`.

### Agent Progress Loader
- `src/main/agentProgress.js` (US-0507): `loadAgentProgress(root, space, dirName, {exec, nowMs})` reads the plan, the last commit subject and the review records. It starts with `assertName(space)` and `assertName(dirName)`, so a project without a space throws.

### Velocity Parser
- `src/main/parsers/velocity.js` (US-0303, listed only): `intentMetrics`, `storyMetrics`, `projectMetrics`, `parseMarkerHistory`, `isoWeek` (used by the weekly share).

### Features Parser
- `src/main/parsers/features.js`: `parseOverview`, `parseEpic`, `statusOf`, `epicStatusOf`, `storyIdsIn`, `isValidFeaturesPath`. Pure; never throws.

### Releases Parser
- `src/main/parsers/releases.js` (253 lines). Pure; no Node imports, so the renderer uses it too.
  - `releaseOf(text)` gives `{planned, released}`; `setReleaseMarker(text, storyId, version|null)` changes the head line and the segments that name that story alone; a bad version throws.
  - `buildReleases`, `releaseOptions`, `nextVersions`, `newReleaseError`, `canDelete`; `planHeading`, `isHeadingOnly`, `addPlanRows`, `removePlanRows`; `PLANNING_BRANCH_DEFAULT`, `isValidBranchName`; `DELIVERY`, `lifecycleTag`, `ruleStatus`.

### Questions Parser
- `src/main/questions.js` (199 lines): `pendingQuestions(events, {project, intent})` from AI-DLC's audit events (`DECISION_RECORDED`, `STAGE_AWAITING_APPROVAL`, `QUESTION_ASKED` open them; answers, gates and stage events close them), `parseOptions`, `auditEvent`, `auditContext`. Pure.

### Notifications
- `src/main/notify.js`: system notifications for agent events and audit questions, decided once per event id through Alert Plan.

### PTY Manager
- `src/main/pty.js`: lazy `node-pty`; agent or shell sessions per project.

### Exec Runner
- `src/main/exec.js`: `runFixed(file, args, {cwd, timeout = 10 s, exec, env, maxBuffer})` uses execFile with no shell and the login shell's PATH. `exec` is injectable for tests.

### Tools Registry
- `src/main/tools.js`: `TOOL_IDS` (aidlc, claude, opencode, gh, shell, and `specify` since US-1405), saved paths, PATH lookup, `toolPath`, `probeTool`.

### Harness Detection
- `src/main/harness.js` (60 lines): `detectHarnesses(root, {exec})` gives `{id, label, selectable, installed, cli}` per table entry. `installed` comes from the markers and `cli` from `<cli> --version`. It never rejects. The opencode markers are AI-DLC's own files, so a Spec Kit project on opencode reads as not installed.

### Settings Store
- `src/main/settings.js`: the app's `settings.json` in userData. `sanitize` keeps known keys only; per-root `projectSettings` go through `sanitizeProject` (capped at 200 projects). Exports `PLANNING_BRANCH_DEFAULT`, `PLANNING_PUSH_DEFAULT` and `settingsNow()`. Writes are queued.
  - The project keys: `featureDocs`, `featuresPath`, `harness`, `harnessTabs`, `delivery`, `modelProfiles`, `planningBranch`, `ratesPath`, `handoff`. An invalid value is left out, so the default applies.
  - `setProjectSettings` throws for a bad value and merges `modelProfiles` and `handoff` per key. The key is the real root path.

### Setup Helper
- `src/main/setup.js` (154 lines): `getSetupInfo(root, {harness, exec})` gives the git state, the other harness folders, `aidlc --version` and a `config --harness <id> --dry-run` preview with its counts, plus the plugins. `runSetup` refuses without a clean preview and runs fixed steps one by one. One run per root at a time.

### AI-DLC Config Reader
- `src/main/aidlcConfig.js`: read-only `aidlc config <section> --show --json --harness <h>`, `checkHarness`, `CONFIG_WATCH_PATHS`.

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
- `src/main/git.js`: fixed git with `safeArg`: status, fetch, remote changes, `show`, conflicts, `listReleaseTags`, `lastCommitSubject`, `originUrl`, `behindCount`, `changedFiles`, `predictConflicts`, `remoteStoryBranches`, the epic history; for planning `currentBranch`, `worktreeAdd`, `worktreeRemove --force`, `pushRef`; for Free flight `commitsBetween` and `committedFiles` (a fixed `git log`/`git diff --name-only` range, `exec` injectable).

### Updater
- `src/main/updater.js`: the GitHub release check, asset pick and checksum, install, relaunch.

### File Editor Service
- `src/main/fileWrite.js` (138 lines, US-1001): `readForEdit` gives `{content, mtimeMs, hash, size, readOnly}`; `writeFileSafe` refuses an engine-owned, out-of-root or non-file path, a mismatch returns `{conflict: true, disk}`, and the write is atomic and keeps the mode; `writeAtomic` writes a temp file beside the target then renames (no fsync); `isEngineOwned`, `listTree`, `TREE_SKIP`, `MAX_EDIT_BYTES` (2 MiB). It knows nothing of the feature docs.

### Features Loader
- `src/main/features.js`: `loadFeatures(root, overviewRel)` gives `{available, overviewPath, overviewText, overviewHash, intro, epics[], plans[], warnings}`, with sha256 hashes of the UTF-8 text. Also `plansDir`, `featureWatchPaths` and `loadStoryLinks`.

### Releases Service
- `src/main/releases.js` (162 lines): `setStoryRelease` throws for a bad id, an unknown story or a released story, then writes the epic, the overview and the plan rows, each only if its text changes and each hash-checked (two or more writes, not one transaction). `createRelease` checks with `newReleaseError` and writes with `wx`. `deleteRelease` checks `canDelete`, then the hash, then unlinks. `readRuleStatus`.

### Planning Record
- `src/main/planningRecord.js` (69 lines, US-0607): `KINDS = ['setRelease', 'createRelease', 'deleteRelease']`; `recordFile(userData, root)` = `<userData>/planning/<sha1(root)>.json`; `readRecord` gives `{protectedMain?, actions}` and drops invalid actions; `addAction`, `markCommitted`, `removeActions`, `setProtectedMain`, all through one promise queue for every project and `writeAtomic`.

### Planning Sync
- `src/main/planningSync.js` (416 lines, US-0606, US-0607). Constants: `BRANCH = 'dash/planning'`, `MAIN = 'main'`, git timeout 30 s.
  - `applyAction` runs one operation; it is idempotent and gives `{changed}` or `{conflict}`.
  - `commitActions` picks the target and either applies and commits in place (with the renderer's hashes) or in `withWorktree` (`<userData>/planning/wt-<sha1[:12]>`, removed in `finally`). `serial(root, fn)` keeps one operation at a time per root, in this process only.
  - `planAction` records, then commits; a throw or conflict removes the action, a refused commit keeps it pending, success marks it committed. `reapplyLost`/`reapplyStep` re-apply every recorded action.
  - `runCycle` re-applies, then pushes: no origin gives `noRemote`, offline gives an error; it fetches and learns protection with `gh api` once; `pushAll` rebases each source and pushes `HEAD:<target>`; a "protected branch" refusal retargets the docs branch; after a push it removes the committed actions, deletes `dash/planning` and, on the docs branch, runs `openPull`.
  - `createScheduler` gives `{status, pushNow, kick, tick}`. A throw becomes `{error: {kind: 'git'}}`.

### Team Activity
- `src/main/teamActivity.js` (222 lines, US-1201, US-1203) and `src/main/platforms/` (listed only): `machinesOf` and `loadMachines`, `possibleCollisions`, `matchPull`, `openQuestions` and `loadOpenQuestions`, `storyComments`, `collisions`. Pure except the two loaders. Not part of Astrometrics despite the name.

### Usage Snapshot
- `src/main/usageSnapshot.js` (listed only): this machine's cost snapshot in `.thadeus/usage/` (US-0209).

### Token Readings
- `src/main/tokenReadings.js` (78 lines): `readingOf(intentCost, now)`, `addReading` (30 s gap, at most 2000), `readReadings`, `recordReading(root, dirName, reading)` into `.thadeus/tokens/<dirName>.json` with `writeAtomic` after `resolveInRoot` (a `.thadeus` link out of the root is refused). Only `project:cost` calls the writer; the Free Sessions Reader and the Free Share Rules only read.

### Token History
- `src/main/tokenHistory.js` (155 lines, US-0215): `loadTokenHistory`. Recorded readings win; otherwise it rebuilds from the Claude Code transcripts the ledger names, read only under `~/.claude/projects`, counting calls inside the audit's stage windows. Cached in memory, never written. Both inputs are AI-DLC's.

### App Menu
- `src/main/menu.js`: the menu template, `menu:command`, menu state.

### Main i18n
- `src/main/i18n.js`: the main process language.

### Agent Channel
- `src/main/agentChannel.js`: per-session folders in userData; event files in, answer files out.

### Agent Event Store
- `src/main/agentEvents.js` (569 lines, US-0506, US-0213, US-0214, US-0030): open agent events per project, the state machine, answers, the session signals and the activity rows (`KIND_ACTIVITY`, `feedActivity`, 250 ms push, 30 s idle push).
  - `move` is the one transition and deletes only on `ended` (3 s later for `KEPT`); `list` returns every state, sorted by `byPager`. `OPEN` = `shown`, `timedOut`. `addHandoff` keeps one handoff per session.
  - It also emits `onTouch` and `onActivity`, which feed the Pulse Hub.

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
- `src/preload/index.js` (188 lines at `90031e2`): `window.bridge` with named members only (see `api-documentation.md` section 1). One `call(channel)` or `subscribe(channel)` per member, so a new channel is one line here.
  - Feature docs: `loadFeatures`, `getStoryLinks`, `setStoryRelease`, `createRelease`, `deleteRelease`, `getPlanningStatus`, `pushPlanning`, `getLifecycleRuleStatus` and `onFeaturesChanged`.
  - Editor: `readFileForEdit`, `writeFile`, `watchOpenFiles`, `onFileChanged`.
  - Astrometrics: `pulse: {list, onChanged}`.
  - Free flight (`:234-241`): `freeFlight: {list, rename, timeline, promote, frameworks, share, onChanged}`. Each line carries its US comment and the shape it returns.
  - There is no planning-status subscription.

## Shared (`src/shared/`)

### Agent Activity Model
- `src/shared/agentActivity.js` (US-0214): `reduceActivity`, `activityRows`. Pure; no agent text by construction.

### Turn Classifier
- `src/shared/turnKind.js` (124 lines, US-1502, US-1508; re-read at `2895d6b`): `TURN_RULES = ['command', 'audit', 'shard', 'carry', 'session', 'free']` and `classifyTurns(lines, {sessionId, activeIntent, activeFeature, auditTurns, shardIntent})`, which gives `[{turn, kind: aidlc|speckit|free, ref, sub, rule}]`, the first matching rule per turn. Pure; imports nothing; used by main and by the turn tooltip keys `turnKind.rule.*`.
  - The rules, in order: a leading `/speckit-` or `/aidlc` command; an audit `HUMAN_TURN`/`HOST_TURN` of the same session timed inside the turn (a binary search over the session's sorted audit turns); this clone's audit shard growing across the turn; a carry from the previous turn; the session's own kind; else `free`.
  - `subOf(stage)` gives `'stories'` for `user-stories`, `'planning'` for another known non-build stage, else null. `BUILD_STAGES` is the fixed set.
  - It is per-turn only. It has no notion of a session's size, duration or tool count, and it does not aggregate. Any session-level qualification must be built on its output, not inside it.

### Free Share Rules
- `src/shared/freeShare.js` (77 lines; US-1506; read at `2895d6b`): the pure weekly-share rules behind `freeflight:share`. `freeShareByWeek(turns)` groups turns into ISO weeks and days, sums their working time and dollars, and flags the current week as partial. It takes turns and cost readings only: it has no knowledge of turn kinds or of the list's membership gate, so a change to that gate does not reach it. `Intl` supplies the number and date formats; the ISO week comes from `parsers/velocity.js`. Used by the Share block in the view through the bridge.

### Free Share Cache
- `src/main/freeShareCache.js` (79 lines; US-1506; read at `2895d6b`): the second cache on this path, beside the session index. It remembers the turn list derived per journal file so `freeflight:share` (read apart from the list, so it never holds the list up) does not re-parse every journal on every call. It reads through the same journal files, keys on the file and its size or offset, and never writes the journal. Two caches over one file set is the main duplication risk in this area: a change to how turns are parsed must be made in both the index and this cache, or the share and the list will disagree.

### Harness Table
- `src/shared/harnesses.js` (112 lines): six harnesses with markers, CLI, `commands` and `perAgentModels`; only `claude` and `opencode` are `selectable` and have `commands: {aidlc: '/aidlc'}`. Helpers: `selectableHarness`, `setupHarness`, `defaultSetupHarness`, `resolveHarness`, `scopesDir`, `harnessCommand(entry, suffix)`. The marker dirs also feed `fileWrite.js`'s engine-owned list.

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
- `src/shared/agentText.js`: the one sanitizer for agent text (used by the row titles' emoji and Markdown stripping).

### Agent Order
- `src/shared/agentOrder.js`: `byPager`, rank question/permission 0, reply 1, handoff 2, then `arrivedAtMs`, `tabId`, `seq`.

### Alert Plan
- `src/shared/alertPlan.js`: one alert decision per kind and setting.

### Locale Files
- `src/shared/locales/sv.json`, `en.json`: every UI text, nested by view. Planning keys under `features.planning.*` and `features.release.*`; Astrometrics under `pulse.*`; Free flight under `freeFlight.*` with the turn rules under `turnKind.rule.*`.

## Renderer (`src/renderer/`)

### Spec Kit Feature Overview
- `SpeckitFeatures.jsx`: loads and refreshes the feature collection, preserves selection while a folder exists, otherwise selects the active feature; lists non-archived features by default with an archived filter; reports the visible count; renders version/read errors, quick commands, and selected detail.

### Spec Kit Feature Detail
- `SpeckitFeatureDetail.jsx`: six derived workflow steps, task completion count and grouped read-only task rows, then read-only file links; the active feature's next command; archive actions supplied by the list parent.

### Spec Kit Shell
- `SpeckitShell.jsx`: labelled project region in a generic `Frame`; order is title, `SpeckitProgress`, `SpeckitFeatures`.

### Spec Kit Progress
- `SpeckitProgress.jsx`: fetches agent progress on mount and matching agent-event/Spec-Kit pushes; renders waiting question and active feature readouts with source labels, or an empty/error state. No polling.

### US-1412 renderer comparison
- The Spec Kit layout has feature navigation plus selected detail, with a full task list and file links in the detail; it has no summary/progress visualization across features in the overview component.
- AI-DLC uses `ListDrawer` and `IntentDetail` (`DiagonalFrame`, readouts, tabs). Free flight now uses the same drawer/detail composition and section tabs. Spec Kit is a distinct shell and grid.

### US-0807 Focused Components

- **Project Service**: `summarizeIntent` derives `parked`, `parkedStage`, `parkedAt` through `parkedFromAudit`.
- **IPC Router**: `intents:park` and `intents:unpark` delegate to `intentPark.js`; after either the park status is refreshed and the renderer list is notified.
- **ResumeButton**: a stage-aware parked label, blocks while the agent is busy/asking/running, unparks before sending, uses the active terminal harness's AI-DLC command.
- **AgentDialog**: pages hook and audit events with harness labels; not the resume controller.
- **Harness Table**: maps Claude Code and opencode to `/aidlc`; `harnessCommand` returns null without one.

### PulseView
- `src/renderer/PulseView.jsx` (607 lines, US-0418 to US-0427): the Astrometrics view inside an LCARS `DiagonalFrame`.
  - Data: `pulse.list` once, then `pulse.onChanged` replaces `snap`; `focusOptions` and `focusedSnap` are memos; `scene = buildScene(focusedSnap)`; `readouts()` runs on every render.
  - Stage fit: a ResizeObserver on the stage, the scrolling parent and the terminal panel, a `MutationObserver` on the whole document (subtree), and `window.resize`.
  - Draw loop: keyed on `[scene, themes, geo, dpr]`; rebuilds the ring texture only when the size or sectors change, eases the layout, then a 30 fps `requestAnimationFrame` loop that stops when `isSettled`, pauses while hidden, and is woken by a pointer change. Reduced motion draws one still frame per change.
  - Pointer: hover, drag to tilt (±25°) or pan, wheel and keys to zoom (0.5 to 4), click opens a file, double-click resets the tilt. A screen-reader line repeats the callout. HUD arm: harness legend and fifteen one-minute bars.

### Pulse Scene
- `src/renderer/pulse/scene.js` (2146 lines, US-0418 to US-0427) with the vendored `pulse/vendor/` (pretty-events, MIT; `ring.js`, `callouts.js`, `layout.js`, `random.js`).
  - Scene: `buildScene(snapshot, {name})` gives words per agent, folder sectors, files with angles, one bundle per touch, `lastByFile`, `lastByLink` and a flash list.
  - Frame: `drawFrame(ctx, scene, ring, geo, themes, now, opts)` draws brackets, scope, ring, marks, ring pulse, file names, link bolts, spheres, asteroids, soft flashes and the hover callout.
  - State across frames: the last frame's spheres, `SEEN`/`SHOWN`, `RING_CACHE`, `FITTED`, `netCache` (never pruned), `MEASURERS`.
  - Exports for the view and tests: `isSettled`, `hitTest`, `isOnRing`, `readouts`, `fitRing`, `clampTilt`, `clampZoom`, `clampPan`, `zoomAt`, `easeLayout`, `sceneAngles`, `ringKey`, `lcarsTheme`.
  - Caps: `FLASH_CAP = 8`, `NAMES = 24`, `STRIKE_GAP_MS = 120`, every flicker at most 3 Hz, alpha at most 0.8.

### Renderer Bootstrap
- `main.jsx`, `index.html`: fonts, theme, the language before the first render, the CSP.

### App Shell
- `App.jsx` (772 lines): project tabs, the left arm, settings, menu commands, dialogs.
  - Tabs hold `{projectId, root, name, detection}`; `project:detected` replaces `detection`. `ui[projectId]` holds `{view, configSection, featuresTab, teamSection}`; `meta[projectId]` holds `{showFeatures, intentCount, harness, delivery, busy, lastIntentChangeAt}`.
  - The arm: `ArmBlock` wraps `Block`; `ArmSubtabs` is the indented sub-block group, used by Features, Configuration and GitHub. The default-view block carries the count `figure` and a `live` strip while an agent works. The Free flight block is a plain block with no figure, no strip and no sub-blocks; when Free flight is the default view (a project with "Neither"), it is the first block.
  - `offered` = features (docs), config, editor always; plans, cost, velocity, github only `isAidlc`. The first block is "Intents", or "Set up" when not AI-DLC. Agent dialog wiring: `receiveAgentEvents` opens the dialog on a fresh open event, `dialogEvents`/`popupEvents` feed it, `hasNewQuestion` closes it.

### ProjectView
- `ProjectView.jsx` (roughly 720 lines): one `TerminalProvider` per project, with `useProject` (inside `AidlcProject`) and `useFeatures`; the `view === '<id>'` branches.
  - `AidlcProject` holds the intents, cost, velocity and github views; otherwise `SetupAidlc` shows in the same place.
  - It repeats App's `offered` table and handles the terminal menu commands (`answer`, `handoff`, `type`, `restart`, show). It resolves the agent harness and restarts the agent tab when `isAidlc` turns true. `ConfigView` and `AddHarnessDialog` only show in AI-DLC.
  - The intents view is `.project-mode` (kept mounted, hidden for `features`, `config`, `editor`, `pulse` and `freeflight`) → `AidlcProject` → `.project-body` → `aside.intents-col` (`IntentList`) plus `section.content` (`IntentDetail`, else a `Frame` with `intents.pick`).
  - `FreeFlightView` is kept mounted beside it with `hidden={view !== 'freeflight'}` (`:574`), so its state survives a switch; it renders its own `.project-mode`/`.project-body`. `PulseView` mounts only while `view === 'pulse'`. Below the main area: `LatestMessageStrip` (not on `pulse`), then `TerminalPanel`.

### TerminalContext
- `TerminalContext.jsx`: the tab registry, `type`, `sequence`, `restart`, `anyBusy`, `answer`, `state`.

### TerminalPanel
- `TerminalPanel.jsx`: xterm sessions bound to ptys, the tab bar, quick commands.

### Terminal Control
- `terminalControl.js` (115 lines): the activity signal (`createActivity`, idle after `quietMs`), `waitFor`, `runSequence` (wait for idle, write, wait up to 3 s for the echo), `sendHandoff`, `shellQuote`, `dropText`. Pure. Framework-neutral.

### Picker Reader
- `picker.js`: reads Claude Code's picker from the screen rows. Pure.

### AgentDialog
- `AgentDialog.jsx` (775 lines): the LCARS modal pager for questions, permissions, replies and the handoff page. Stays mounted while closed; the shown page is `pageId`, else `lastIndex`; "+n nya" counts ids not seen when the page first showed; `settled` marks a hook page that is no longer open.

### ReplyPage
- `ReplyPage.jsx`: the reply page, sanitised Markdown.

### LatestMessageStrip
- `LatestMessageStrip.jsx`: the newest agent reply line per project.

### AgentHooks UI
- `AgentHooksStrip.jsx`, `AgentHooksSection.jsx`, `AgentHooksPreview.jsx`; `useAgentHooks`. `harnessLabel` is what Free flight uses for a harness chip.

### ResumeButton
- `ResumeButton.jsx` (92 lines): resumes an in-flight intent through the idle agent tab. The command is `harnessCommand(terminal.harness)`. It waits while any agent tab works or asks, a live session runs the active intent, or the audit was written in the last 10 minutes (`ELSEWHERE_MS`). It types `/aidlc` without Enter, or submits `/aidlc intent <dir>` first for another intent.

### IntentList
- `IntentList.jsx` (394 lines): the reference Free flight now matches.
  - `ListDrawer viewId="intents" title count live controls={sort select} className="intent-drawer"`; inside it `div.intent-list` holds, in order: `children` (the space select, the stale banner), `div.filters` (search, status, scope), `SelectBar`, `ul.intent-rows[role=listbox]`, and the empty text.
  - Each row is `li.lcars-e-rise` with `stagger(n)`, wrapped in a `Tooltip` around `button.intent-row.status-<status>[.is-selected][role=option]`, with `span.intent-row-top` (slug, badge, `ParkedMark`, `RowCost`) and `span.intent-row-meta` (plan · status, steps dots), optional flags, and `ResumeButton` for the selected row only.
  - Rows are memoised (`memoByValue`); `sortIntents` and `filterIntents`.

### IntentDetail
- `IntentDetail.jsx` (537 lines): `article.intent-detail[.is-entering]` with `useEntrance('intent:<dir>')`, a `DiagonalFrame` (`intent-df`, title, sub, tag, corner, footer, readouts, arm), then `header.intent-head` (chips and `RenameControl`), `.intent-progress` dots, the request text and banners, `.detail-tabs` of `Block as=button role=tab` tiles, and `TabIn` with `.detail-body`.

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
- `AgentProgress.jsx` (US-0507, US-0214): hook rows or audit rows (`fromHooks`).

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
- `ProjectSettingsView.jsx` (282 lines): `PROJECT_SECTIONS`, `DocsSection`, `AgentSection`, `useSectionSave`; `confirmHarnessSwitch` uses `window.confirm`.

### SettingsView
- `SettingsView.jsx`: the app settings tabs; exports `Section` and `RadioBlocks`.

### ConfigView
- `ConfigView.jsx`: AI-DLC configuration per installed harness, working agents, models. It reloads on `config:changed`.

### ConfigEdit
- `ConfigEdit.jsx`: `ChangePanel`, `ActiveEditor`, `DefaultsEditor`, `GuardSwitches`, `GuardLock`, `ModelPicker`.

### CostRulesSection
- `CostRulesSection.jsx` (US-0212, listed only).

### PlansView
- `PlansView.jsx`: plans, stages, save, edit, delete.

### FeaturesView
- `FeaturesView.jsx` (758 lines): epics, stories, filters, `StatusBadge`, `StoryDetail` and the Releases tab.
  - `ReleasePicker` (in a story's detail) sends `{storyId, version, epicHash, overviewHash}` from the current `features`. It has only its own `busy` flag: once it answers, a second pick can go out with the same, now old, hashes.
  - `ReleasesView`: New release, Add story, Remove and Delete; `write()` locks while `sentWith === features`, so the lock lifts on any new `features` object; a refusal unlocks at once and shows one sentence; success stays locked until the next reload.
  - `PlanningSync`: calls `getPlanningStatus(projectId, first)` on mount (with `opened` true) and on each `features` change; renders nothing unless `pending > 0`, `reapplied`, `prOffer` or `error`; Push now calls `pushPlanning`.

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
- `Lcars.jsx`, `AuctumMark.jsx` (625 lines at `6ea7890`): `BARS`, `elbowRadii`, `Elbow`; `Pill` (actions, tone `primary`/`quiet`/`alert`/`notice`); `SegBar`, `Hairline`; `Block` (navigation and readout, with `tone`, `size`, `strip`, `selected`, `figure`, `index`); `ReadoutTable`, `Meter`, `SegMeter`; `SectionHeading`; `ListDrawer` (the heading with `controls` and the fold toggle, the folded stack, state kept per `viewId`); `stagger(n)`, `useEntrance(viewKey)`, `useChanged`, `Changed`, `TabIn`; `DiagonalFrame` (title bar, `sub`, `tag`, `corner`, `footer`, `readouts`, `arm`, body); `RoundFrame`, `Bar`, `Frame`, `Hairlines`; `progressStates`, `dotsLabel`, `Dots`, `Readout`.

### FreeFlightView
- `src/renderer/FreeFlightView.jsx` (701 lines, US-1503, US-1504, US-1505, US-1506, US-1507, US-1509; re-read at `2895d6b`). Default export `FreeFlightView({projectId, hidden, onMeta, onOpenIntent})`.
  - Data: `bridge.freeFlight.list` and `.share` and `.frameworks` on a showing (never while hidden); a reload on `freeFlight.onChanged`, and at most once per `RELOAD_MS` on `agentActivity.onChanged` for the project; `live` is the set of session keys with a running agent row. Errors show as a `banner-error`.
  - Root: `div.project-mode[hidden]` → `div.project-body` → `aside.intents-col` (`ListDrawer viewId="freeflight"`, count, `live`, a sort `lcars-select`) and `section.content` (`FreePanel`, else a `Frame` with the loading/empty text).
  - Inside the drawer, in order: the error banner, the unrebuildable-source lines, `FreeShare` (the weekly block), `div.filters` (search, status, source), the `intent-select` bar with the total, then `ul.intent-rows`.
  - `FreeRow` (`memoByValue`): `li.lcars-e-rise` with `stagger(n)` → `button.intent-row` with `span.intent-row-top` (`intent-slug` from `rowTitle`, rebuilt badge, `free-flight-kind` badge, `promotedTo` badge, cost) and `span.intent-row-meta`; a `PromoteMenu` per row.
  - `FreePanel`: `intent-df` (`DiagonalFrame`) with the session head (harness chip, branch chip, rebuilt badge, `PromoteMenu`), `.intent-progress` readouts, a rebuild-error banner, the not-recorded line, and tabs whose body holds the turns, the files and the commits, or `FreeTimeline`.
  - Helpers: `rowTitle` (saved title → first changed file → first prompt → start time), `sortSessions` (date, cost, name), `filterSessions` (live/finished, rebuilt/recorded, text over the title, branch and changed files). All three are display-only.
  - `total` sums the visible sessions and leaves out a `sub === 'stories'` session.
  - Test ids: `free-flight-view`, `-session`, `-total`, `-sort`, `-search`, `-status-filter`, `-source-filter`, `-kind`, `-rebuilt-badge`, `-promoted-badge`, `-rebuild-error`, `-readouts`, `-not-recorded`, `-source-unavailable`, `-list-empty`, `-detail-empty`, `-loading`, `free-share*`, `free-timeline*`, `free-row-promote`, `free-detail-promote`. Locale keys: `freeFlight.*`, `turnKind.rule.*`, `cost.*`, `intents.*`.

### Free flight vs the intents list (US-1509 gap table, read at `6ea7890`; status at `2895d6b`)

What Free flight should reuse, and what it lacked at `6ea7890`. All of it uses existing components, classes and tokens, with no new colours (EPIC-15 "Done").

| Aspect | Intents (reference) | Free flight at `6ea7890` | Gap |
|---|---|---|---|
| Mounting | `.project-mode` > `.project-body`, kept mounted | `section.free-flight-view` straight in `.project-main`, remounted per switch | closed: it renders `.project-mode > .project-body` and is kept mounted with `hidden` |
| Entrance | `useEntrance` → `.is-entering`; rows `lcars-e-rise` + `stagger` | rows animate, nothing sets `.is-entering` | closed: `useEntrance('freeflight:<projectId>:<hidden>')` |
| List heading | `ListDrawer` + sort `lcars-select`; `live` prop | total text in `controls`; no `live` | closed: sort select in `controls`, `live={anyLive}` |
| Filters | search, status, scope | none | closed: search, status (live/done), source (rebuilt/recorded) |
| Row shape | `intent-row.status-*`, badges, right-hand steps | flat row, one meta string | closed: row top with slug/badges/cost, meta below |
| Row tooltips | `Tooltip` with keyboard parity | only the cost tooltip | partially closed |
| Telling rows apart (AC4) | slug | title, else start time | closed: title → first changed file → first prompt → time |
| Badges | `intent-badge` / `intent-parked` | "Rebuilt" as `lcars-chip` | changed: `intent-badge` for kind and promotion, chip for rebuilt |
| Memo | `memoByValue(IntentRow)` | plain component | closed: `memoByValue(FreeRow)` |
| Empty, loading | `p.muted` + `Frame` pick text | nothing while loading | closed: `-loading`, `-list-empty`, `-detail-empty` |
| Detail frame | `DiagonalFrame` | bare `div.free-flight-detail` | closed: `intent-df` with tabs |
| Detail head | chips, `RenameControl` (`Pill` → form) | `setup-actions`, bare `<input>`, `button.btn` | closed: `PromoteMenu` and the LCARS form classes |
| Detail sections | `.detail-tabs` + `TabIn`; `ReadoutTable` | `h4.section-title` + `ul.refresh-list` | closed: tabs; the readouts use `intent-progress` |
| Turns | n/a | one "Free" chip per turn, plus the rule tooltip | open: per-turn time and cost only; no tools |
| Commits link | `a.lcars-pill.lcars-pill--quiet` | bare `<a>` | changed: a `#n` link in the panel |
| Arm | count `figure` + `live` strip | plain block | open: still no count, no live strip, no sub-blocks |

The table is kept as the record of the US-1509 work. The remaining open rows (turn detail, arm figure) are product decisions, not defects.

### Tooltip
- `Tooltip.jsx`, `tooltipPlacement.js` (US-0414). `tests/renderer/noNativeTitle.test.jsx` forbids native `title=`.

### Format Helpers
- `format.js`: status labels, `formatTime`, `formatDuration`, `stageTitle`, cost and token formats (`formatUsd` in Free flight).

### Theme Tokens
- `tokens.js`: CSS tokens for xterm.

### useProject
- `useProject.js` (137 lines): per project tab, the intent list, the selected detail, cost, models and `lastIntentChangeAt`. It reloads only what a `project:changed` names, matched on `projectId` and `space`, and highlights new audit keys for 4 s.

### useFeatures
- `useFeatures.js`: settings, features, story links and the lifecycle rule. On `features:changed` it calls `loadDocs()`, which runs `getProjectSettings` and `loadFeatures`. There is no request id: two reloads in flight can land out of order.

### Feature Docs Prompt
- `featureDocsPrompt.js`: the request typed into the agent tab to create feature docs.

### Theme Stylesheet
- `theme.css`: the LCARS tokens on `:root` and the component styles.
  - The header comment holds the US-0417 LCARS rules: containment, the gaps, the bar scale, the colour rule (slate structure, steel live, white key value, coral alert, amber focus only), the shape rule (pills are actions, square blocks are navigation, a left strip carries state, no boxed cards) and the entrance.
  - Palette: `--bg`, `--slate-0..5`, `--steel-*`, `--coral`, `--amber`, `--white`, `--text`, `--text-2`, `--muted`, `--on-light`, `--alert`, `--go` and their alpha forms. Anatomy: `--arm` 150, `--bar` 18.
  - Layout: `.project-main` (grid area `main`, flex column), `.project-mode` (flex 1, `overflow:auto`), `.project-body` (flex row, gap 16), `.content` (flex 1, column); the drawer `.lcars-drawer` (`--lw` 310) and `.lcars-drawer-content` (`overflow:auto`).
  - Rows: `.intent-list`, `.filters`, `.intent-rows`, `.intent-row` (`--row-tab`, `::before` strip, hover, selected, `.status-in-flight`), `.intent-row-top`, `.intent-slug`, `.intent-badge`, `.intent-parked`, `.intent-cost`, `.intent-row-meta`, `.intent-steps`, `.intent-row-flags`.
  - Detail: `.intent-detail`, `.intent-head`, `.detail-tabs`, `.detail-body`; Free flight adds `.free-share` and `.free-timeline`.
  - Terminal: `.terminal-panel` (grid area `term`, `clamp(180px, 24vh, 240px)` when open), `.terminal-foot`, `.lcars-select--bar`, `.terminal-footbar`.

## Build, CI and tests

### Release Workflow
- `.github/workflows/release.yml` (115 lines): on a `v*.*.*` tag and on pull requests into `main`.
  - `verify`: checkout with full history, gitleaks, a tag-equals-`package.json` check (tags only), `npm ci`, `npx vitest run tests/ --coverage` (with `THADEUS_REQUIRE_DASH=1`), `npx eslint .`, `npx prettier --check .`.
  - `build-mac` and `build-linux` (ubuntu-22.04, `check-glibc.mjs`) need `verify`; `release` (tags only) writes `SHA256SUMS.txt` and runs `gh release create --generate-notes`.
  - There is no end-to-end job, no built app in `verify`, and no display server.

### Perf Runner
- `scripts/perf.mjs` (437 lines, US-0080, US-0427) with `scripts/perf-lib.mjs`: `npm run perf` builds, then launches `out/main/index.js` through Playwright's `_electron` with a temp fixture project and stand-in tools, hidden and unthrottled, at device scale 2 by default.
  - Full run: startup, memory per arm view, 60 s idle CPU, then the LIGHT Astrometrics scenario, compared with `docs/perf/baseline.md` (exit 1 on a regression). `--only astrometrics-heavy` runs the HEAVY scenario alone.
  - `feedPulse` replaces the `pulse:list` handler and pushes synthetic snapshots (LIGHT 150 files, about 4,000 touches, every 1 s; HEAVY 400 files, 4,800 touches, every 250 ms). `measurePulse` times each frame's JS and samples renderer CPU once a second.

### Build Scripts
- `scripts/`, `electron.vite.config.mjs`, `vitest.config.mjs`, `eslint.config.mjs`.

### Packaging Config
- `electron-builder.yml`, `package.json`, `build/`.
- `package.json`: `thadeus` 0.2.9 plus the release under way, `main: out/main/index.js`. Scripts: `dev`, `build`, `build:mac`, `build:linux`, `test`, `coverage`, `lint`, `format`, `format:check`, `perf`, `screenshots`, and `postinstall`.

### Dialog Hook Script
- `.thadeus/hooks/dialog.sh` (78 lines): the POSIX sh hook bundled into main with `?raw`. It never parses the payload.

### Test Suite
- `tests/main`, `tests/renderer`, `tests/e2e`, plus `tests/helpers`; see `code-quality-assessment.md`.

### Free Flight Tests
- The eight files that pin the current behaviour of this area, read (not run) at `2895d6b`:

| File | Cases | Lines | Covers |
|---|---|---|---|
| `tests/main/freeSessions.test.js` | 64 | 841 | The all-free exclusion (`:111-139`), the commit-range cache (`:200-242`), summary/index equivalence (`:664-680`), titles, per-turn costs, `promotedTo`, `sub` |
| `tests/main/freeShare.test.js` | 10 | 94 | Week bucketing, partial weeks, days, cost sums |
| `tests/main/freeShareCache.test.js` | 11 | 191 | The per-journal turn cache and its loop-back |
| `tests/main/turnKind.test.js` | 21 | 209 | Rule order, `subOf`, the groupings |
| `tests/main/journal.test.js` | 19 | 262 | The `FIELDS` whitelist, turn edges with `git`, the 5 MB cap, the 90-day prune |
| `tests/main/auditTurns.test.js` | 5 | 84 | Audit turn extraction and time sorting |
| `tests/renderer/FreeFlightView.test.jsx` | 40 | 606 | Rows, panel tabs, promote menu, share block, `filterSessions`, reload rules |
| `tests/e2e/freeFlight.spec.js` | 3 | 274 | The built app's list, detail and promote flow |

- No case measures a session's size, tool count, duration or investigation, because no such notion exists in the code.
- No case asserts that the list and the weekly share return the same session set, so a qualification rule applied to one and not the other would pass every current test.

### Test Fixtures
- `tests/fixtures/`: agent events, hooks, audit, features, ledger, picker screens, a sample project.

### Project Docs
- `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `LICENSE`, `docs/` (including `docs/perf/baseline.md` and `docs/features/epic-15-free-flight.md`).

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

## US-1510 focused scan addendum

### What the area is made of

| Component | Path | Role in filtering |
|---|---|---|
| Journal Writer | `src/main/journal.js` | Decides what reaches disk (the `FIELDS` whitelist) and writes the turn edges with `git`. |
| Free Sessions Reader | `src/main/freeSessions.js` | Reads incrementally, classifies, applies the one all-free gate, summarises. |
| Turn Classifier | `src/shared/turnKind.js` | Owns the per-turn kind. Nothing else assigns one. |
| Audit Turns Reader | `src/main/auditTurns.js` | Supplies the audit turns the `audit` rule binds to. |
| Transcript Backfill | `src/main/journalBackfill.js` | Writes `rebuilt` lines, which carry no `path` and no `git`. |
| Free Share Cache | `src/main/freeShareCache.js` | The second cache over the same files, for the share. |
| Free Share Rules | `src/shared/freeShare.js` | Pure week and day sums over turns and readings. |
| Journal Span Builder | `src/main/parsers/journalSpans.js` | The timeline's per-tool spans, from raw lines. |
| FreeFlightView | `src/renderer/FreeFlightView.jsx` | Display-only sort, filter and total. |
| IPC Router | `src/main/ipc.js` | The `freeflight:*` handlers and the two caches' wiring. |
| Free Flight Tests | `tests/main`, `tests/renderer`, `tests/e2e` | The eight files in the table above. |

### Where a new notion would attach

- A session-level qualification belongs beside the all-free gate in the Free Sessions Reader, as a small pure predicate, so it can be tested like the Turn Classifier.
- It must not go into the Turn Classifier: that module is per-turn and has no aggregate.
- It must not go into the Free Share Rules: that module has no knowledge of turn kinds or of list membership.
- If it must apply to the weekly share, it has to sit in the turn aggregation both paths use, or the Free Share Cache must call the same predicate.
- Per-tool measures need new summary fields in the Free Sessions Reader (`RULE_FIELDS`) and an index version bump from 3; the journal already holds `tool` and `toolId`, so no journal format change is needed.

## v0.4.9 focused scan addendum (read at `7bc7bd5`)

### Journal Writer
- `src/main/journal.js` (226 lines): unchanged since the US-1510 entry. `path` comes only from the adapter's `ev.path`; opencode's busy-starts-a-turn rule means its turns carry no `command`.

### Agent Adapters
- `src/main/agentAdapters.js` (489 lines): `claudeToolStart` resolves paths with Claude Code's `cwd`; the opencode `session.tool.input.started` mapping passes `d.cwd ?? null` as cwd and root, so an absolute path is "outside" and no `path` reaches the journal (US-0098 cause). `UserPromptSubmit` sets `command` from the first word only.

### Free Sessions Reader
- `src/main/freeSessions.js` (542 lines): `allTurnsFree` (`:477`) is still the whole-session gate; per-turn data kept is `RULE_FIELDS` only; commits are the whole `firstHead..lastHead` range (`cachedCommits`, `:460`); `lastTurnBucket` credits tokens by the last turn's kind.

### Transcript Backfill
- `src/main/journalBackfill.js` (442 lines, read whole): `linesOfTranscript` and `linesOfOpencodeSession` keep identifiers only (tool name, id), so rebuilt sessions never qualify.

### Turn Classifier
- `src/shared/turnKind.js` (124 lines): `byShard` is clone-wide; `bySession` back-fills the first command to earlier turns and carries it to every later undecided turn.

### Free Qualification Rule
- `src/shared/freeQualification.js` (44 lines; US-1510): `qualifiesFreeSession`, `isProjectFilePath` (`NOT_PROJECT`: `aidlc`, `.thadeus`, `node_modules`, `out`, `dist`, `coverage`). Refuses a session with any framework turn (`hasFrameworkTurn`).

### FreeFlightView
- `src/renderer/FreeFlightView.jsx` (701 lines): `FreeRow` copies `IntentRow`; `FreePanel` has no `arm` and four tabs (Timeline stacks Waterfall, AgentTree, Replay; `cost={null}`).

### IntentList
- `src/renderer/IntentList.jsx` (394 lines): `IntentRow` is module-private (`memoByValue`), with `RowCost`, `ParkedMark`, `ResumeButton`; exports `sortIntents`, `filterIntents`, `planName`, `ParkedMark`, `ArchivedMark`.

### IntentDetail
- `src/renderer/IntentDetail.jsx` (539 lines): `TABS` pipeline, timeline, units, waterfall, replay, cost, velocity, comments, files; arm = live `TokenView` or a `token-view-open` block to `TokenDetail`; all keyed on `cost.perIntent[dirName]`.

### PulseView
- `src/renderer/PulseView.jsx` (627 lines): stage height from `fit()` (`:219`, foot bar top, `STAGE_MIN` 160, short-arm switch); Busiest = `name · harness [TAG]`; Tools HUD lists every harness; legend keys are CSS boxes.

### Pulse Scene
- `src/renderer/pulse/scene.js` (2693 lines): `fitRing` uses `min(w, h)`; file labels cut to the band inside the ring with `cleanWord` (emoji and markdown stripped); `sphereName` strips `aidlc-` and `-agent`.

### End-to-end Tests
- `tests/e2e/` (10 specs and helpers, 1776 lines): `_electron` launches of `out/main/index.js`; fixtures from `tests/fixtures/project` and `plain-folder`; `freeFlight.spec.js` builds hook and rebuilt journals with git heads. Screenshots go to `tests/.tmp/` behind `THADEUS_PERF_HIDDEN=1`; no `toHaveScreenshot` baselines; no Astrometrics spec.
