# API Documentation

The app has no network API. Its surfaces are listed below. The EPIC-14 contracts (detection, settings, token log, terminal commands) are in section 8; the Astrometrics contracts are in section 10; the Free flight contracts are in section 11; the Spec Kit overview renderer contract is in section 12.

## 1. Preload Bridge (`window.bridge`, `src/preload/index.js`)

Every member is named; no generic `invoke` or `send` is exposed. The groups:

| Group | Members (selection) |
|---|---|
| Project | `pickProject`, `openProject`, `closeProject`, `getSpaces`, `getIntents(projectId, space, onlyDirs)`, `getIntent(projectId, space, dirName)`, `getCost`, `getVelocity`, `getTokenReadings`, `getAgentProgress(projectId, dirName)`, `getModels`, `detectHarnesses`, `onProjectChanged`, `onProjectDetected`, `onWatchError` |
| Agent activity (US-0214) | `agentActivity.list(projectId)`, `agentActivity.onChanged(fn)` |
| Astrometrics (US-0418) | `pulse.list(projectId)`, `pulse.onChanged(fn)` (`:132`) |
| Free flight (US-1503–US-1509) | `freeFlight.list`, `rename`, `timeline`, `promote`, `frameworks`, `share`, `onChanged` (`:234-241`; section 11) |
| Files and editor | `readFileForEdit` (`file:read`), `writeFile` (`file:write`, hash-checked), `watchOpenFiles`, `listTree`, `onFileChanged`, `revealInFinder`, `openInEditor`, `pathForFile` |
| Terminal | `ptySpawn`, `ptyWrite`, `ptyResize`, `ptyKill`, `onPtyData`, `onPtyExit` |
| Git (read-only) | `getGitStatus`, `gitFetch`, `getRemoteChanges`, `showRemoteFile`, `getConflicts`, `onGitHeadChanged` |
| Team (US-1201) | platform, pulls, collisions, machines, comments, merge note |
| AI-DLC config | `getAidlcConfig`, `getWorkingAgents`, `previewConfigChange`, `applyConfigChange`, `previewGuardLock`, `applyGuardLock`, `onConfigChanged` |
| Models (US-0904) | `getModelOptions(projectId, harness)`, `previewModelChange(projectId, change)`, `applyModelChange(projectId, change)`, `checkModels(projectId, harness)` |
| Cost rules (US-0212) | `costRulesStatus`, `previewCostRules`, `applyCostRules` |
| Setup and tools | `getSetupInfo`, `runSetup`, `getTools`, `pickTool`, `saveTool`, `resetTool`, `getAidlcUpdateStatus`, `getAidlcProjectPlans` |
| Feature docs | `loadFeatures`, `getStoryLinks`, `setStoryRelease`, `createRelease`, `deleteRelease`, `getPlanningStatus`, `pushPlanning`, `getLifecycleRuleStatus`, `onFeaturesChanged` (lines 85-95, 138) |
| Settings and app | `getSettings`, `setSettings`, `getLanguage`, `getProjectSettings(projectId)`, `setProjectSettings(projectId, partial)`, `getAppInfo`, `openExternal(key)`, `openLicenses`, `toggleFullscreen`, `sendMenuState`, `onMenuCommand`, `openDocsUrl` |
| Updates | `checkUpdate`, `downloadUpdate`, `installUpdate`, `relaunchApp`, `skipUpdate`, `revealUpdate`, `onUpdateState` |
| Questions, agent dialogs | `listQuestions`, `onQuestions`, `setActiveProject`; `agentEvents.*`, `agentHooks.*` |

Since US-0608 there is a planning push, `onPlanningChanged` (`features:planningChanged`), and `resolvePlanning` (`features:resolvePlanning`).

## 2. IPC Channels (`src/main/ipc.js`)

All invoke handlers sit in one `<area>:<verb>` table, plus the agent handlers from `agentIpc.js` and `hooksHandlers()`. `registerIpc` wraps each one so that a failure is logged and rejects to the renderer (the renderer strips the "Error invoking remote method" prefix). Every handler checks `projectId` through `project(projectId)`.

Push channels (main to renderer):

| Channel | Payload | Sent when |
|---|---|---|
| `project:changed` | `{projectId, space, dirNames[], indexChanged, costChanged}` | the debounced intents, ledger or usage watch fires |
| `project:watchError` | `{projectId, message}` | the watcher fails |
| `config:changed` | `{projectId}` | config files, plan folders or the inflight file change, or a config, model, guard-lock or cost-rules apply succeeds |
| `questions:changed` | the waiting questions of every open project | `refreshQuestions` after an intent change |
| `features:changed` | `{projectId}` | the docs watcher fires; after every successful planning action; after a cycle that re-applied or pushed; after `projectSettings:set`; after `planningStatus` re-applied |
| `git:headChanged` | `{projectId}` | `.git/HEAD` changes |
| `agent:activity` | `{projectId, rows}` | 250 ms after an accepted hook event of the project, and 30 s after its last one |
| `pulse:changed` | `{projectId, snapshot}` (section 10) | at most every 2 s after a touch, a file change or an activity change of an open project, whether or not Astrometrics is shown |
| `freeflight:changed` | `{projectId}` (section 11) | a transcript backfill rebuilt or updated a session, or a pending promotion resolved |
| `pty:data`, `pty:exit`, `agent-events:*`, `agent-hooks:changed`, `update:state`, `menu:command` | various | terminal, dialogs, updater, menu |

### Models channels (US-0904; kept, not re-verified)

| Channel | Arguments | Returns |
|---|---|---|
| `models:options` | `projectId, harness` | `{harness, editable, reason?, models[], efforts[], applied{}, configured[], usage}` |
| `models:preview` | `projectId, change` | `{command, dryRun\|null, error?, estimate\|null}` |
| `models:apply` | `projectId, change` | `{ok: true, command, output}` or `{ok: false, command, error}` |
| `models:check` | `projectId, harness` | `aidlc config models --check` result as a value |

`change = {harness, where, agent?, preset?, group?, model?, effort?}`, with exactly one of `agent`, `preset` and `group` (as of `2b5d6a4`).

### `projectSettings:get` / `projectSettings:set`

`get` returns `projectSettings[root]` or `{featureDocs: 'auto', featuresPath: 'docs/FEATURES.md'}`. `set` passes only the known fields on: `featureDocs`, `featuresPath`, `harness`, `harnessTabs`, `delivery`, `modelProfiles`, `planningBranch`, `ratesPath`, `handoff` (`ipc.js:1221-1231`). Afterwards it restarts the feature-docs watch and sends `features:changed`.

### `project:intents`

`{intents[], warning}`. Each intent has `{uuid, slug, dirName, scope, status, missingOnDisk, missingInIndex, date, active}` from `intents.json` and the folders on disk, plus `{stateScope, plan, request, currentStage, stateStatus, done, executed, activityAt, error?, stale?}` from the state file.

### `project:intent`, `project:cost`, `project:velocity` (not re-read)

- `project:intent` is `{dirName, state, graph, pipeline, events, units, directive, files, warnings}`;
- `project:cost` is `summarizeLedger`'s shape with `machines` and `partial`;
- `project:velocity` (US-0303) is the intent, story and project metrics.

## 3. External Commands (through `runFixed`, no shell)

- **`aidlc`**: `--version`; `config <section> --show --json --harness <h>`; `config … --dry-run`, `engine config set`, `config flags`; `config models --show --json | --check | <policy> --harness <h> --project|--local --yes|--dry-run`; `engine scope save`, `engine graph compile`, `update --check`. Timeouts: 10 s for reads in `models.js`, 20 s in `modelChoice.js`, 120 s for config apply.
- **`git`** (`git.js`): fixed commands with `safeArg`. Release planning (`planningSync.js`, 30 s per call) adds writes:
  - `status --porcelain -z --untracked-files=all -- <doc paths>`, `add -A -- <files>`, `commit --quiet -m <subject> -- <files>`, `reset`;
  - `worktree add|remove|prune`;
  - `rev-parse --verify`, `rev-list --count`, `check-ref-format --branch`;
  - `fetch --quiet --prune origin`, `rebase`/`rebase --abort`;
  - `push --quiet origin HEAD:refs/heads/<target>`, `merge --ff-only`, `branch -D dash/planning`.
  - The Astrometrics file observer (`watcher.js`) runs `git ls-files -oi --exclude-standard --directory` once at start and `git check-ignore -q -- <rel>` once per changed file.
- **`gh`** (the saved path or `gh`, 30 s): `api repos/{owner}/{repo}/branches/main/protection`, `pr create --base main --head <docs branch>`, `pr merge <branch> --squash`; and the updater's release lookup (fallback).

Free flight adds no command of its own: git reads go through `git.js` `commitsBetween` / `committedFiles`, and the journal writer runs `rev-parse HEAD`, `status --porcelain` and `currentBranch` per turn edge (`journal.js`).

## 4. AI-DLC Files Read (contracts the app depends on; not re-read)

| File | Parser | Fields used |
|---|---|---|
| `aidlc/spaces/<s>/intents/intents.json` | `parsers/intents.js` | `dirName`, `slug`, `scope`, `status`, `uuid` |
| `<intent>/aidlc-state.md` | `parsers/state.js` | Project Information, Current Status, stage checkboxes |
| `<intent>/runtime-graph.json` (git-ignored) | `parsers/runtimeGraph.js` | stages, `bolt_dag` |
| `<intent>/audit/*.md` | `parsers/audit.js` | `## Title` blocks with `**Key**: value` fields |
| `<intent>/.aidlc-engine/active-directive.json` | none | `kind`, `stage`, `delivery` |
| `<intent>/construction/[<unit>/]code-generation/code-generation-plan.md` | `planSteps` | `- [x]` / `- [ ]` lines |
| `aidlc/.aidlc-sessions/usage-ledger.json` | `parsers/ledger.js` | schemaVersion 3 `usd` and token entries |
| the inflight file (`INFLIGHT_PATH`) | `inflightCount` | `entries.length` |

The audit events used (`WORKFLOW_*`, `PHASE_*`, `STAGE_*`, `GATE_*`, `PLAN_APPROVAL_*`, `REVIEW_*`, `SUBAGENT_*`, `WORKTREE_CREATED`, `BOLT_*`) and their fields are as recorded at `bbfb4c0` and `0ebb196`.

## 5. Feature-doc Contracts (re-read at `39a3dbf`)

- Story head line: `**US-XXYY: Title** <marker> <status text>` (`STORY_HEAD`), with the markers 📋 🚧 ✅ 🚀. "for vX.Y.Z" means planned, "Released in vX.Y.Z" means released (case-insensitive).
- `setReleaseMarker(text, storyId, version|null)` changes only the story's head line, and the segments of a `**Status (…):**` line or a table row that name that story alone (split on `·`, `. `, `|`). A segment that names several stories is left alone.
- Release plans: `docs/releases/X.Y.Z.md` beside the overview's folder (`plansDir`), starting `# Release plan vX.Y.Z`. `addPlanRows` and `removePlanRows` work on the first table whose header starts with `| Story |`.
- Tags `vX.Y.Z` with their creator dates; a planned story whose tag exists is `stale`.
- Hashes: `loadFeatures` gives `overviewHash`, each epic's `hash` and each plan's `hash`, as the sha256 of the UTF-8 text. `writeFileSafe` compares them with the sha256 of the bytes on disk.

## 6. Agent Progress Contracts (read at `0ebb196`, not re-verified)

- `agents:progress(projectId, dirName)` returns audit rows `[{kind: 'build'|'review'|'agent', key, unit, agent, stage, startedMs, endedMs, status, minutes, ...}]`. A build adds `steps`, `unreadable`, `commit` and `worktree`; a review adds `reviewer`, `verdict`, `record`, `severities`.
- `agentActivity:list(projectId)` and `agent:activity` return hook rows `[{key, kind: 'main'|'agent', parent, sessionId, tabId, harness, agentId, agentType, state, tool, reason, error, sinceMs}]`.
- Hook channel (`dialog.sh`, protocol C1 v1): an event file is `THADEUS-EVENT v1 <kind> <secret>` followed by the raw hook payload. The adapters keep only `IDENT`-shaped fields.

## 7. Release Planning Contracts (US-0606, US-0607; read at `39a3dbf`)

### Invoke channels

| Channel | Arguments | Returns |
|---|---|---|
| `features:load` | `projectId` | `loadFeatures(...)` plus `tags` |
| `features:setRelease` | `projectId, {storyId, version\|null, epicHash, overviewHash}` | `{ok, inPlace, error?}` or `{conflict: rel}`; throws for an unknown or released story |
| `features:createRelease` | `projectId, version` | same; throws for a bad or known version |
| `features:deleteRelease` | `projectId, {version, hash}` | same; throws when `canDelete` refuses |
| `features:planningStatus` | `projectId, opened` | `{pending, reapplied, noRemote, prOffer, error}`; `opened === true` re-applies lost actions first |
| `features:pushPlanning` | `projectId` | runs a cycle now (ignores idle), then the status |
| `file:read` / `file:write` | `projectId, rel[, content, {mtimeMs, hash}]` | `readForEdit` / `writeFileSafe` result; engine-owned paths throw |

`error` is `{kind: 'offline'|'conflict'|'push'|'commit'|'git', reason?, files?}`. `pending` is the count of every recorded action, committed or not.

### Planning record (`<userData>/planning/<sha1(root)>.json`)

```json
{ "protectedMain": true, "actions": [
  { "id": "uuid", "kind": "setRelease", "storyIds": ["US-0608"], "version": "v0.2.10", "at": "ISO", "state": "pending" } ] }
```

Invalid actions are dropped on read; an unreadable file reads as empty (and warns). `kind` must be in `KINDS`, `version` must be `vX.Y.Z` or null, and `storyIds` must be `US-\d{4}`.

### Commit subjects

`subjectOf`: `docs: plan US-A, US-B for vX.Y.Z; plan vX.Y.Z; remove the plan for vX.Y.Z; take US-C out of their release`. With no actions (agent edits only) it is `docs: update the feature docs`. The pull request title is the single subject or `docs: release planning`.

## 8. Framework-dependent Contracts (EPIC-14 area, read at `90031e2`)

### Detection (`project:open`, `project:detected`)

- `project:open(dir)` returns `{projectId, root, name, detection}`.
- `detection` is `{isAidlc: true, activeSpace, spaces[]}`, or `{isAidlc: false, reason}`. `reason` is `errors.notAidlc` (no `aidlc/spaces/`) or `errors.noSpace`.
- `activeSpace` is `aidlc/active-space` when it names a space, else `default`, else the first.
- `project:detected {projectId, detection}` is pushed once, when `aidlc/spaces/<space>` appears in a folder opened without AI-DLC.
- No other field exists. A `framework` must be added to this payload, or sent beside it.

### Project settings (`projectSettings:get|set`)

- They are stored in `userData/settings.json` → `projectSettings[<real root path>]`, capped at 200 roots. Nothing is stored in the repository.
- `get` returns the saved object or `PROJECT_DEFAULTS`.
- `set` validates each known key and throws on a bad value. `ipc.js:1298-1310` passes only the nine known keys, so a new key (for example `framework`) must be added in three places: `sanitizeProject`, the checks in `setProjectSettings`, and the `ipc.js` pass-through.

### Token log (`tokens:readings`, `.thadeus/tokens/`)

- The file is `.thadeus/tokens/<dirName>.json`, an array of `{at, input, output, cacheWrite5m, cacheWrite1h, cacheRead, usd}`, at most 2000 readings, 30 s apart.
- `dirName` must match `^[\w.-]+$` (`tokenReadings.fileOf`), which Spec Kit names such as `001-photo-albums` do.
- Writer: only `project:cost`, from AI-DLC's `aidlc/.aidlc-sessions/usage-ledger.json`, for intents with `status === 'in-flight'`.
- Reader: `tokens:readings(projectId, dirName, space)`. It looks the name up in the intent list; a finished intent without readings is rebuilt from the ledger's transcript sessions inside its audit stage windows (`tokenHistory.js`).
- A Spec Kit project has neither a ledger nor an audit log, so both the writer and the rebuild need a new source.

### Terminal commands (renderer only)

- `HARNESSES[].commands` is `{aidlc: '/aidlc'}` for `claude` and `opencode`, and `{}` for the others. `harnessCommand(entry, suffix)` returns `commands.aidlc + suffix`, or null.
- Resume types `"/aidlc"` (no Enter) for the active intent. For another one it runs `sequence`: `"/aidlc intent <dir>"` with Enter, then `"/aidlc"` without. The folder name must match `^[A-Za-z0-9][A-Za-z0-9._-]*$`.
- Quick commands: `QUICK_COMMANDS = [' --status', ' --doctor', ' continue']`, typed without Enter.
- All of them go through `TerminalContext.type(tab, text, {submit})` or `sequence(tab, steps)`, then `pty:write`. No main channel builds commands; the text never crosses into main except as pty input.

## 9. Park and Resume Contracts (US-0807 focused scan)

- `intents:park(projectId)` delegates to `park(root)`, refreshes park status, and returns the service result.
- `intents:unpark(projectId, dirName)` loads the intent list, supplies known on-disk names and the current active intent to `unpark`, refreshes park status, and returns the result.
- The renderer bridge exposes `unparkIntent(projectId, dirName)`. `ResumeButton` awaits it for a parked intent and types no command on failure; after success it types the AI-DLC command selected from the active terminal's harness entry.
- The project service derives parked status and `parkedStage` from audit events, and merges these fields into intent rows. The scanned contract does not identify an audit field or channel for parked/resumed harness attribution; this bounded scan makes no claim about other modules.
- The agent dialog selects and labels harness-specific hook events, while audit fallback questions use the project's running harness. This interaction dialog contract is separate from intent resume.

## 10. Astrometrics Contracts (US-0428 focused scan, read at `eaa7f031`)

### `pulse:list` and `pulse:changed`

- `pulse:list(projectId)` (`ipc.js:1532`) returns `hub.list(projectId)`, a fresh snapshot (an empty store's when the project has none), or null before the hub exists.
- `pulse:changed {projectId, snapshot}` is pushed by the hub's batch timer (`PUSH_MS = 2000`) to the project's sender.
- `snapshot = {agents, files, touches}`:
  - `agents[]`: `{id, label, name, group, harness, intentId, active, count}`; `id` is `main:<sessionId>`, `agent:<sessionId>:<agentId>` or `unattributed` (always last).
  - `files[]`: `{path | outside, kind, lastAt, deleted, agents[], weight (0..1 over 10 min)}`; past `GROUP_LIMIT = 200` marks one per folder, `{path: <dir>, folder: true, count, …}`.
  - `touches[]`: `{agent, harness, intentId, path | outside, kind: read|write|delete, at}`, oldest first, the last 15 min, at most `TOUCH_LIMIT = 5000`.
- No content, tool input or absolute path is sent (US-0418 FR5). `pulsePaths` gives at most `MAX_PATHS = 20` paths per tool call, each cut to 256 characters.

### Hub inputs (`createPulseHub`)

- `touch({projectId, agent, tool, toolId, paths, phase, at})`: a start adds one touch per path; a write tool holds its paths until 2 s after its end; a shell tool marks the session as running a shell.
- `fileChange(projectId, {path, kind})`: dropped while a write tool holds the path, else one touch per running shell's agent (or `unattributed`).
- `setAgents(projectId, agents)` and `setActive(projectId, root | null)` (starts or stops the file observer).

### opencode timeline mapping

`opencodeActivityEvents({sessions, parts, messages}, projectRoot)` gives time-sorted events `{sessionId, harness: 'opencode', agentType, agentId?, ref?, atMs, name: agentStart|prompt|stop|toolStart|toolEnd, tool?, toolId?, paths?}`. Only finished (`completed`/`error`) tool calls are mapped; a child session becomes an agent of its parent.

### `scripts/perf.mjs` (US-0080, US-0427)

- `npm run perf` builds and runs three launches (`PERF_RUNS`), measuring startup, memory per view, idle CPU (60 s), then the LIGHT Astrometrics scenario (10 s), and compares with `docs/perf/baseline.md` (`--write-baseline` writes it).
- `--only astrometrics-heavy` runs only the HEAVY scenario (15 s, with synthetic pointer input); `--scale=<n>` sets the device scale (default 2); `PERF_SHOT=<png>` saves a screenshot.
- Figures: `pulseFrames`, `pulseFps`, `rafFps`, `pulseFrameMs` (median), `pulseFrameP95Ms`, `pulseFrameMaxMs`, `pulseRendererCpu`, `pulseCpuMsPerFrame`. What they can and cannot show is in `code-quality-assessment.md`.

## 11. Free Flight Contracts (US-1509 focused scan, extended by the US-1510 scan, read at `2895d6b`)

### Channels

| Channel | Arguments | Returns or payload |
|---|---|---|
| `freeflight:list` (invoke) | `projectId` | `{sessions, sources}` (shape below) |
| `freeflight:rename` (invoke) | `projectId, key, title` | nothing. `writeTitle` throws for a bad key (`^[a-z]+-[\w.-]+$`, no `..`) or a non-string title; trims and cuts to 200 characters; an empty title removes it |
| `freeflight:timeline` (invoke) | `projectId, key` | `{status: 'ok'\|'empty'\|'error', spans, commits, rebuilt}`; a key that is not a journal name throws |
| `freeflight:promote` (invoke) | `projectId, key, framework` | `markPending`'s result; records `{framework, at, known names}` so the two hours of waiting can be resolved |
| `freeflight:frameworks` (invoke) | `projectId` | `['aidlc'\|'speckit', …]` in preference order: the saved choice, else the newest intent or feature folder |
| `freeflight:share` (invoke) | `projectId` | week rows `{partial, days, weeks}` or `[]` |
| `freeflight:changed` (push) | `{projectId}` | a transcript backfill rebuilt or updated a session, or a pending promotion resolved |

Bridge: `window.bridge.freeFlight.{list, rename, timeline, promote, frameworks, share, onChanged}` (`preload/index.js:234-241`). The view also listens to `agentActivity.{list, onChanged}` for live marks.

### Session shape (`listFreeSessions`, `freeSessions.js:441-479`)

```
{ key: '<harness>-<sessionId>', harness, sessionId, title: string|null, startMs: number|null, branch: string|null,
  turns: [{turn, kind: 'free', ref: null, rule}], sub: 'stories'|null,
  files: string[] (written paths first, then committed ones), changedFiles: string[] (the same union),
  turnList: [{at, prompt, costUsd?}], firstPrompt: string|null,
  commits: [{hash, subject, pull: {number, url}|null}], cost: number|null (USD of bucket free-<key>),
  rebuilt: boolean, error: string|null, promotedTo: {framework, name}|null }
```

- Only sessions whose every turn is `free` are listed. One AI-DLC or Spec Kit turn leaves the session out. So every `turns[].kind` is `free`, and `rule` is the deciding rule (`turnKind.rule.*` tooltip). The test at `tests/main/freeSessions.test.js:111-139` pins the exclusion cases.
- `sub` is `'stories'` when a written path is an epic file; the view then leaves that session's cost out of the free total.
- A turn in `turnList` carries no time span, tool count or file list. It has a start time, a prompt and, when a reading falls inside it, a cost. Per-turn duration or tool detail would need new summary fields: `freeSessions.js` keeps only `RULE_FIELDS` (`name`, `turn`, `atMs`, `command`, `shard`, `reason`, `prompt`) and drops `tool`/`toolId` in `compactLine`.
- `sources = [{harness, available: false, reason}]` from `backfillSources`, for installed coding tools whose outside sessions cannot be rebuilt.
- Journal line fields Free flight keeps in memory (`KEPT_FIELDS`): `name`, `turn`, `atMs`, `command`, `shard`, `reason`, `path`, plus `git.head` and `git.branch`. Rebuilt lines carry no `path` and no `git` (`journalBackfill.js:65-150`).

### Files the view depends on

- `.thadeus/journal/<harness>-<sessionId>.jsonl` (US-1501 format; `journal.js` `FIELDS` whitelist, 5 MB cap, 90-day prune)
- `.thadeus/sessions.json` (`{[key]: title}`)
- `.thadeus/tokens/free-<key>.json` (per-turn and per-session cost)
- `<userData>/free-flight/<sha1(root)>.json` (session index, `INDEX_VERSION = 3`)
- `<userData>/free-flight/promotions.json` (pending and promoted sessions; US-1506)

## 12. Spec Kit overview renderer contract (US-1412 focused scan)

The renderer calls the named preload members `speckitFeatures(projectId)`, `getAgentProgress(projectId)` and subscribes using `onSpeckitChanged(callback)`; the Spec Kit progress component also subscribes to `agentEvents.onChanged`. Pushes are filtered by `projectId`. `speckitFeatures` supplies version support, features, the active feature and per-file errors. Feature records expose `dir`, optional `number`, `name`, `active`, `archived`, `flow`, task counts/phases and file paths. Selecting a file calls the existing artifact reader with `editable={false}`. No new API was identified or required by that scan. This entry describes renderer usage, not a fresh audit of main/preload implementation.

## US-1412 focused scan addendum

The application has no network API. That scan documented renderer-facing bridge usage only; main/preload implementation was not deeply inspected. The members and their consumers are the five listed in section 12 (`speckitFeatures`, `onSpeckitChanged`, `getAgentProgress`, `agentEvents.onChanged`, and the existing artifact read passed `editable={false}`). No additional API or endpoint was identified. Existing product bridge inventory is retained in the durable CodeKB; section 12 is the single copy of that contract.

## US-1510 focused scan addendum

### Filtering contract (what exists, read at `2895d6b`)

- The only filter on the free-session list is the all-free rule in `listFreeSessions` (`freeSessions.js:429-432`): `turns.length > 0 && turns.every((t) => t.kind === 'free')`.
- `freeflight:list` has no filter argument. There is no channel, query parameter, payload field or setting that admits, excludes or thresholds a session by size, tool count, duration, file changes or investigation depth. A search of the tree for `incidental`, `meaningful` and `qualif` finds only the story text in `docs/features/epic-15-free-flight.md`.
- The renderer's `filterSessions` (`FreeFlightView.jsx:62-71`) is a display filter over three controls only — live/finished, rebuilt/recorded, and a text query over the row title, the branch and the changed files. It cannot hide an incidental session; it only narrows what the list already contains.
- `freeflight:share` reads the same session/turn set through `cachedTurns` and `freeShareByWeek`; it does not pass through `listFreeSessions`. A qualification rule added to `listFreeSessions` therefore would NOT change the share, and a rule added to the turn aggregation would change both. This is the point that decides where the rule belongs.
- Journal records keep per-turn `tool` and `toolId` on disk (`journal.js` `FIELDS`), so the raw material for a tool-count or tool-kind measure exists. They do not survive into the summary: `compactLine` and `RULE_FIELDS` drop them. A measure built on tool counts needs a new summary field and an index version bump (`INDEX_VERSION = 3` today), because the cached index stores the summaries.

### Contract constraints for a change (what a new field may and may not do)

- A new per-session field must be added in `freeSessions.js` only; `preload/index.js` needs a one-line comment change at most, and no new channel is needed if the rule stays internal.
- The journal format is owned by `journal.js`; its `FIELDS` whitelist is what a hook event may persist. Adding a persisted field is a format change that the 90-day prune and the 5 MB cap do not protect against, so a derived measure is preferable to a persisted one.
- Activity, cost and history views read the journal and the token log directly, not `freeflight:list`. Anything removed from the list remains available there; a filter must not delete journal files.

## v0.4.9 focused scan addendum (read at `7bc7bd5`)

### Free flight contracts the fixes touch
- Journal line (`journal.js` `FIELDS`): `path` is written only from `ev.path` when project-relative; turn edges carry `git {head, branch, dirty}` and `shard`. Rebuilt lines carry `rebuilt: true`, `prompt` on the first line, no `path`, no `git`.
- Summary index: `INDEX_VERSION = 3` under the app's folder; an entry with `parts[]` (US-0096). A per-turn field needs version 4, or the old summaries stay.
- `listFreeSessions` output (unchanged shape): `{key, harness, sessionId, title, startMs, branch, turns, sub, files, changedFiles, turnList, firstPrompt, commits, cost, rebuilt, error, promotedTo}`. `cost` is dollars from `free-<key>` + `stories-<key>` buckets, not the `cost.perIntent` shape `TokenView`/`TokenDetail`/`CostTab` take.
- `qualifiesFreeSession({turns, changedFiles|changed, commits})`: false on any framework turn; true on a commit; else any `isProjectFilePath` path.

### Astrometrics contracts
- `pulse:list` agents carry `{id, label, name, group, harness, intentId}`; `name` = `<agentType> · <4-char id>` for subagents, null for the main session; `group` is the app session id.
- `readouts(snapshot, now, name)` returns `{perMinute, files, busiest, bars}`; `busiest` is the passed `name()` of the agent with the highest `count`.

### Test contract for visual baselines
- `playwright.config.mjs` sets no `expect.toHaveScreenshot` options and no `snapshotPathTemplate`; e2e launches `out/main/index.js` with `THADEUS_E2E_USER_DATA`, and design passes skip unless `THADEUS_PERF_HIDDEN=1`.
