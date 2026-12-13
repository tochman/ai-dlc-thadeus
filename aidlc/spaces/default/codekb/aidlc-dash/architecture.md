# Architecture

## Architecture Analysis

### System Overview

The app is a single Electron app with three processes:
- **main** (Node): file reads, watchers, ptys, CLI calls, the agent hook channel;
- **preload**: `window.bridge`, a named, narrow API;
- **renderer**: React 19 in a sandboxed window with contextIsolation and a CSP.

Pure modules in `src/shared/` and some parsers in `src/main/parsers/` (`features`, `releases`, `ledger`, `velocity`) are bundled into both sides. The data sources are the project's AI-DLC files, its git history, the `aidlc` CLI's JSON output, and the agent hook events. There is no database and no server. The app's own data lives in `userData/`: `settings.json`, and since US-0607 the planning record `planning/<sha1(root)>.json`.

### Architectural Style

A modular monolith on the desktop, split along Electron process lines. Main is organised as service modules behind one IPC router (`ipc.js`, 1379 lines at `90031e2`). The renderer is a tree of view components with two data hooks (`useProject`, `useFeatures`) and a per-project terminal context. The evidence:
- `ipc.js` imports almost every main module and keeps per-project state in a `projects` map (root, space, watchers, sender, caches, pending previews);
- `preload/index.js` exposes one `invoke` wrapper per channel and no generic invoke.

### Component Relationships

```mermaid
flowchart LR
  subgraph Renderer
    App[App Shell] --> PV[ProjectView]
    PV --> IL[IntentList]
    PV --> ID[IntentDetail]
    PV --> CP[CostPanel]
    PV --> FV[FeaturesView]
    PV --> CV[ConfigView]
    PV --> PSV[ProjectSettingsView]
  PV --> FFV[FreeFlightView]
  FFV -->|window.bridge| PB
    CV --> MP[ModelPicker]
    PV --> UP[useProject]
    PV --> UF[useFeatures]
  end
  UP -->|window.bridge| PB[Preload Bridge]
  UF -->|window.bridge| PB
  FV -->|window.bridge| PB
  MP -->|window.bridge| PB
  PSV -->|window.bridge| PB
  PB -->|ipcRenderer.invoke| IPC[IPC Router]
  subgraph Main
    IPC --> PS[Project Service]
    PS --> PR[Parsers]
    PS --> PA[Project Access]
    IPC --> FL[Features Loader]
    IPC --> PSY[Planning Sync]
    PSY --> PRC[Planning Record]
    PSY --> RS[Releases Service]
    RS --> FWS[File Editor Service]
    IPC --> FWS
    IPC --> GIT[Git Reader]
    PSY --> GIT
    IPC --> W[Watcher]
    IPC --> MC[Model Choice]
    IPC --> SS[Settings Store]
    MC --> EX[Exec Runner]
  end
  PA --> FS[(aidlc/ and docs/ files)]
  FWS --> FS
  SS --> UD[(userData/settings.json)]
  PRC --> UD2[(userData/planning/)]
  EX --> CLI[[aidlc, git, gh]]
```

Text fallback: the views get their data through `useProject` (intents, detail, cost, models) and `useFeatures`. The Features view, the Free flight view, the model picker and the project settings call the bridge directly. Every call goes through the preload bridge to the IPC Router. The router uses:
- the Project Service, with the parsers and Project Access;
- the Features Loader and the Git Reader;
- Planning Sync, which records each release-list action in the Planning Record, runs it through the Releases Service (which writes with the File Editor Service) and commits and pushes with git and gh;
- the File Editor Service for the editor's saves;
- the Watcher;
- Model Choice, which runs `aidlc config models` through the Exec Runner;
- the Settings Store, which keeps per-root project settings in userData.

The PTY Manager and the agent channel are left out here (see `dependencies.md`). The agent progress and release planning paths are drawn under "Interaction Diagrams". The Astrometrics path is drawn under "Astrometrics data path and frame loop" below.

### Data Flow

1. **Opening a project**: `project:open` resolves the root, runs `detectProject`, starts harness detection in the background (`p.harnesses`), then starts the space watcher (`watchSpace` → `watchIntents`), the feature-docs, config and `.git/HEAD` watchers.
2. **Intent list and detail**: `loadIntentList` merges `intents.json` with the folders on disk, plus cached summaries from each state file (`stateScope`, `plan`, `stateStatus`, `done`, `executed`, `activityAt`). `scope` is `intents.json`'s, else the state file's. `loadIntentDetail` reads state, graph, directive, audit and artifacts.
3. **Live updates**: chokidar → `watchIntents` (debounced 300 ms, max 800 ms) → `{dirNames, indexChanged, costChanged}`. `watchSpace` then sends `project:changed` to the renderer and calls `refreshQuestions` in main. It also sets `p.intentChangedAt`, which makes the planning push wait (US-0607 FR3.1). A top-level change under `intents/` (`intents.json`, `active-intent`, a new intent folder) sets `indexChanged`.
4. **Main-side reactions to intents**: `refreshQuestions` recomputes the waiting questions and takes the first computation as a baseline (`startedWith`). Only ids that are new after it give a popup or a notification.
5. **Model changes**: `models:options` runs `aidlc config models --show --json --harness <h>` and caches the result per project. `models:preview` runs the `--dry-run` form and adds a ledger cost estimate. `models:apply` runs the `--yes` form; on success it clears `p.models` and `p.modelOptions` and sends `config:changed`.
6. **Project settings**: `projectSettings:get|set` read and write `settings.json` → `projectSettings[root]`. Writes are queued so that concurrent changes both survive.
7. **Writes**: the app writes its own settings, token readings and usage snapshots (`.thadeus/`), editor saves (hash-checked), release-list actions (markers, plan files; recorded, then committed), the Guard Policy lock and the cost rule block (both after a diff).
8. **Feature docs watch**: `syncFeaturesWatch` (`ipc.js:308`) watches the overview, each epic folder and `docs/releases/` with `watchFiles` (300 ms, max 800 ms). It only sends `features:changed`; nothing is recorded.
9. **Agent progress** (US-0507, US-0214): see "Agent progress today".
10. **Astrometrics** (US-0418 to US-0427): see "Astrometrics data path and frame loop".
11. **Free flight** (US-1501 to US-1508): see "Free flight list and detail".

### Free flight list and detail (US-1509 focused scan, read at `6ea7890`)

**Data, in main.**
- The hook journal writes `.thadeus/journal/<harness>-<sessionId>.jsonl` (US-1501).
- The transcript backfill writes the same files, marked `rebuilt`, for sessions run outside the app (`journalBackfill.js`). It reads only the project's own `~/.claude/projects/<root>` folder and opencode's database. On an update it pushes `freeflight:changed`.
- `freeflight:list` (`ipc.js:757-776`) does the following:
  - reads the merged pull requests (`listMergedPulls`), the token totals (`tokenTotals`) and the titles (`.thadeus/sessions.json`);
  - calls `listFreeSessions`, which reads only the bytes added since the last load (a per-root cache, saved as an index under `userData/free-flight/`);
  - classifies each session's turns with `classifyTurns`, and keeps only sessions whose turns are all `free`;
  - runs `git` once per session for the commits between the first and the last `HEAD`, and matches each commit to a pull request by `US-` id;
  - takes the cost from the `free-<key>` bucket;
  - returns `{sessions, sources}`, where `sources` are the coding tools whose outside sessions cannot be rebuilt.
- A free turn's end credits that bucket (`ipc.js:633-647`, through `lastTurnFree`).

**View, in the renderer.**
- `ProjectView` mounts `FreeFlightView` directly in `.project-main` when `view === 'freeflight'` (`ProjectView.jsx:562`). It is not inside the kept-mounted `.project-mode`/`.project-body` that holds the intents view (`:531`, `:180`). So it remounts and reloads on every switch.
- The view loads once, then again on `freeflight:changed`, and at most once a second on any `agent:activity` push of the project.
- It sorts newest first and picks the first session until another is clicked.
- It renders `ListDrawer` and `SessionRow`s on the left and `SessionDetail` in `.content` on the right.
- Layout bounds: `.free-flight-view` is `flex:1; min-height:0; overflow:auto`, and the drawer content scrolls (`theme.css:1616`, `:582`). The terminal is its own grid area (`term`, `theme.css:1501`). An overlap was not reproduced in this scan.

### Astrometrics data path and frame loop (US-0428 focused scan, read at `eaa7f031`)

Three sources feed one in-memory Pulse store per project in main (`src/main/pulse.js`):
- **Hook touches**: the Agent Event Store's `onTouch` (tool start and end with up to 20 project-relative paths from `pulsePaths`) goes through `wirePulse` to `hub.touch`.
- **opencode timeline**: `refreshOpencodeActivity` runs on project open and every 10 s (`ipc.js:149-155`, `:1220-1224`); `opencodeActivityEvents` maps the stored sessions, messages and parts to the same tool events, and the Agent Event Store ingests only new ones.
- **File observer**: `watchProjectFiles` (chokidar; polling on Linux) runs while the project is open, from `project:open` (`ipc.js:1220`) and from each activity push. Every change after start runs one `git check-ignore`; a change is dropped while a write tool holds the file (2 s grace), else credited to the running shells or `unattributed`.

The store keeps touches for 15 min (at most 5,000) and file marks for 10 min. On any change the hub marks the project dirty and, at most every 2 s, pushes the full snapshot `{agents, files, touches}` as `pulse:changed` to the project's window (`ipc.js:656-659`), whether or not the view is open. Past 200 marks, files merge into one mark per folder.

In the renderer, `PulseView.jsx` keeps the snapshot in state, filters it by the focus select, and builds a scene (`buildScene`) per snapshot. A draw effect keyed on the scene, the theme, the ring geometry and the device pixel ratio runs a `requestAnimationFrame` loop capped at 30 fps (`FRAME_MS = 33`). Each frame calls `drawFrame` (ring, marks, file names, bolts, spheres, asteroids, flashes, callout) and then `isSettled`; the loop stops once settled and is woken by a pointer change or a new scene. It never settles while an agent is active. Under reduced motion one still frame is drawn per change. Hover, tilt and view reach the loop through a ref, but each pointer move still re-renders the React view. The cost of each step is in `code-quality-assessment.md` ("Astrometrics Performance Notes").

### US-0807 Cross-harness resume (focused scan)

The resume control is rendered for an in-flight intent. It uses the terminal's resolved harness to look up the harness-specific AI-DLC command. For a parked intent, it calls the bridge's unpark operation first and types the command only after success; for an unparked intent it types directly when the intent is already active, or submits an intent switch before typing the command for another intent. The intent name is checked before it is inserted into that terminal sequence. Main's park and unpark IPC handlers delegate to the park service and refresh the project's parked status. `projectService` combines the audit-derived parked flag and parked stage with the intent list. `AgentDialog` renders harness-associated interaction events, but its scanned event pager is not the resume control.

```mermaid
sequenceDiagram
  participant RB as ResumeButton
  participant BR as window.bridge
  participant IPC as IPC Router
  participant PS as Project Service
  participant HT as Harness Table
  participant TERM as Agent terminal
  RB->>PS: intent row (parked, parkedStage) and active terminal harness
  RB->>BR: unparkIntent(projectId, dirName) when parked
  BR->>IPC: intents:unpark
  IPC->>IPC: unpark(root, dirName, known intents)
  IPC->>PS: refresh parked status
  IPC-->>RB: unpark result
  RB->>HT: harnessCommand(terminal.harness)
  HT-->>RB: command or null
  RB->>TERM: type command after successful unpark
```

Text fallback: the renderer obtains parked state from project data. When resumed, it calls main to unpark the selected intent, then types the command for the active terminal harness. The scanned path does not include a harness-provenance event or a UI line naming the source and destination harness; the behavior may be implemented elsewhere and requires downstream verification.

### Where AI-DLC is assumed today (EPIC-14 area, read at `90031e2`)

There is one switch: `detectProject(root)` (`projectService.js:49-58`) returns `{isAidlc, activeSpace, spaces}`. `isAidlc` is true only when `aidlc/spaces/` has a space. `project:open` returns it, and the renderer keeps it per tab as `tabs[].detection`.

| Layer | Where | What `isAidlc` (or an AI-DLC path) decides |
|---|---|---|
| Main: open | `ipc.js:759-775` | `watchSpace` (intents watcher, questions, model-profile baseline) or `watchForSetup` |
| Main: re-detect | `ipc.js:337-355`, `watcher.js:219-238` | waits only for `aidlc/spaces/<space>`, then sends `project:detected` |
| Main: per-intent data | `projectService.js` | `aidlc/spaces/<s>/intents/…`, `LEDGER_PATH`, `INFLIGHT_PATH`, the phase folders |
| Main: questions and handoff | `ipc.js:377-397`, `:452-455` | need `p.space`; without one, the list is empty and the handoff has no inputs |
| Main: agents | `ipc.js:867-878` | `agents:working` needs an active intent; `agents:progress` calls `assertName(p.space)` |
| Main: token log | `ipc.js:808-832` | readings written only from AI-DLC's ledger, per in-flight intent `dirName` |
| Main: menu | `menu.js:35` | Cost and other AI-DLC items enabled |
| Renderer: arm | `App.jsx:398-403`, `:588-646`, `:665` | the `offered` views, the first block's label (Intents or Set up), Plans, Cost, Velocity, Github, the foot count |
| Renderer: project body | `ProjectView.jsx:293-306`, `:360-372`, `:413-427`, `:463-482` | `AidlcProject` or `SetupAidlc`, the same `offered` table again, `useFeatures`' space, AI-DLC config sections, Add harness |
| Renderer: commands | `harnesses.js:17`, `:32`, `:109`; `ResumeButton.jsx:35`; `TerminalPanel.jsx:16` | only `commands.aidlc` exists: Resume and the quick commands are `/aidlc …` |

What does not depend on the framework:
- the pty and the terminal tabs;
- the hook channel, the agent event store, the agent dialog and the activity rows (keyed on session and project);
- the editor, git, the Features view, the app settings;
- `projectSettings[root]` in `userData`.

### Release planning today (US-0606, US-0607; read at `39a3dbf`)

- **Record** (`planningRecord.js`): `<userData>/planning/<sha1(root)>.json` = `{protectedMain?, actions: [{id, kind, storyIds, version, at, state: pending|committed}]}`. `KINDS` is only `setRelease`, `createRelease` and `deleteRelease`. An action holds the operation, not file text. All projects share one write queue in the process.
- **Target**: `main`, or `planningBranch` (default `docs/planning`) once `protectedMain` is known. It is learned from `gh api …/branches/main/protection`, or from a push refused as "protected branch".
- **Action** (`planAction`, serialised per root in this process):
  - `addAction`, then `commitActions`.
  - If the checkout is on the target, the operation runs in place with the renderer's hashes for the first story. `commitIn` then commits every changed file under the overview, `features/` and `releases/`, agent edits included.
  - Otherwise the operation runs in a temporary worktree `<userData>/planning/wt-<sha1[:12]>` on `dash/planning`, made from `origin/<target>` (else `origin/main`, the local target, or `main`), with fresh hashes. The checkout is never changed, so on a story branch the release list keeps showing the old markers.
  - A conflict or a throw removes the action again. A refused commit keeps it.
- **Cycle** (`runCycle`, per tick, kick or Push now):
  1. Re-apply every recorded action (skipping failures).
  2. Fetch.
  3. For each source that is ahead of origin (`dash/planning`, or the checked-out target in a detached worktree): rebase onto origin, then push `HEAD:<target>`.
  4. Fast-forward a checked-out target.
  5. Remove the committed actions and delete `dash/planning`.
  6. When the target is the docs branch: `gh pr create` and `gh pr merge --squash`.
- **Scheduler** (`ipc.js:568`):
  - `kick` runs right after an action, but only when idle (online, no waiting question, no AI-DLC write in the last 5 min).
  - `tick` runs every minute for a project that is due (the push interval).
  - `status` keeps the last result in memory only.
- **Waiting count**: `features:planningStatus` returns `{pending: actions.length, reapplied, noRemote, prOffer, error}`. It is read only by `PlanningSync` in the Releases tab, on mount and on each `features` reload.

### Key Design Decisions

- **Read-only, root-confined access** (`projectAccess.js` holds no write calls).
- **The last good value on broken input** (list, detail, graph, directive, ledger caches).
- **Debounced folder watching with a max wait.**
- **Fixed commands only**: every `aidlc`, `git` and `gh` argument comes from tables or a strict pattern (NFR4 in EPIC-09, NFR3 in US-0607). An invalid change throws before anything runs; a failed run comes back as a value.
- **Preview, then apply**: model and config changes show the exact command and its `--dry-run`. File writes (guard lock, cost rules, plan edits) keep the previewed text in main and apply only if the file is unchanged.
- **Hash-checked writes**: the editor and the release list send the hash they read; `writeFileSafe` refuses a changed file. Writes are atomic (temp file and rename).
- **Record first, then write** (US-0607): a release-list action is in the record before any file changes, and leaves it only once it is on the remote target.
- **Pure parsers, shared with the renderer.** `agentActivity.js` and `parsers/releases.js` are pure.
- **The hook script never parses**: `dialog.sh` copies stdin with `cat`; all reading is in the pure adapters.
- **Styling through classes only**: LCARS tokens on `:root` in `theme.css`; tooltips only through `Tooltip.jsx`.
- **Astrometrics is a full snapshot, redrawn from scratch** (US-0418, US-0426, US-0427): main pushes the whole 15-minute window; the renderer rebuilds the scene per snapshot and redraws the whole canvas each frame with no layer caching except the ring texture (and its tilted picture). Per-frame state lives in module-level maps keyed by canvas (`SEEN`, `MEASURERS`, `RING_CACHE`) and in the last frame's spheres.

### Improvement Opportunities

- One boolean, `isAidlc`, carries every framework decision, and the `offered` views table is written twice (`App.jsx:401`, `ProjectView.jsx:360`). A `framework` value and one shared view table per framework would remove the duplicate (EPIC-14).
- `ipc.js` (1379 lines) and `agentHooks.js` (920) are the largest modules and are candidates for splitting. The planning scheduler and context (`ipc.js:540-603`) could move into `planningSync.js`.
- The project-settings field list is repeated in three places (`settings.js` twice, `ipc.js` once).
- `parsers/agentProgress.js` imports `projectService.js`; moving `workingAgents` into a parser would keep the parsers free of Node imports.
- The planning scheduler's results never reach the renderer except through `features:changed` on `reapplied || pushed`. A `planning:status` push would make the waiting count live (US-0608).
- Astrometrics: push only while the view is open, or push deltas instead of the whole window; let an active-but-quiet agent settle the loop; keep the expensive static layers (marks, names, sphere bodies) in cached pictures. These are candidates only; US-0428 is to measure first (see `code-quality-assessment.md`).

- Free flight: mount it as `.project-body` (drawer plus `.content`) like the intents view. Give the detail a `DiagonalFrame`. Cache the pull-request list and the per-session commits between reloads, instead of fetching both every second while a session writes (`code-quality-assessment.md`, "Brownfield Notes for US-1509").

### US-1412 Spec Kit overview (focused renderer scan, current source)

`ProjectView` routes a Spec Kit project's `specs` view to `SpeckitShell`. The shell wraps its heading, `SpeckitProgress`, and `SpeckitFeatures` in one LCARS `Frame`, in that DOM order. `SpeckitProgress` independently requests `getAgentProgress(projectId)` and refreshes on project-matched agent-event or Spec Kit pushes. `SpeckitFeatures` requests `speckitFeatures(projectId)`, keeps the selected feature while its folder remains, otherwise selects the active feature, and refreshes on matching `onSpeckitChanged` events. Its selected detail contains the six file-derived flow steps, task counts/phases, and links that open files in `FileView` read-only. Thus task/artifact detail is already localized to a selected feature, but the overview's separate progress readout precedes the feature list and consumes vertical space before the primary feature navigator.

The AI-DLC reference is the intents view: `ProjectView` keeps it in `.project-mode` and lays out `.project-body` as the `IntentList` drawer alongside `IntentDetail`; the detail uses `DiagonalFrame`, readouts and selectable tabs. FreeFlight now follows this same mounted list/detail structure and uses a `DiagonalFrame` with tabs for session details. Spec Kit currently uses a single outer `Frame`, a two-column `speckit-layout`, and a full in-flow task list in the selected detail; it does not currently have an overview-level feature progress summary derived from completed task/flow state. This is a source comparison, not a prescribed redesign.

### Interaction Diagrams

### Free flight: list to detail (US-1509, read at `6ea7890`)

```mermaid
sequenceDiagram
  participant AR as App arm (ArmBlock)
  participant PV as ProjectView
  participant FV as FreeFlightView
  participant BR as window.bridge.freeFlight
  participant IPC as IPC Router (freeflight:list)
  participant FS as freeSessions.js
  participant TK as turnKind.js
  participant G as git / platform
  AR->>PV: showView('freeflight')
  PV->>FV: mount (projectId), outside .project-mode
  FV->>BR: list(projectId)
  BR->>IPC: freeflight:list
  IPC->>G: listMergedPulls; tokenTotals; readTitles
  IPC->>FS: listFreeSessions(root, ctx)
  FS->>FS: readJournals (new bytes only, per-root cache)
  FS->>TK: classifyTurns(lines) per session
  TK-->>FS: turns; keep only all-free sessions
  FS->>G: commitsBetween(firstHead, lastHead) per session
  FS-->>IPC: sessions [{key, title, startMs, branch, turns, files, commits, cost, rebuilt, error}]
  IPC-->>FV: {sessions, sources}
  FV->>FV: newest first; chosen = selected or first
  FV->>FV: ListDrawer + SessionRow (intent-row classes)
  FV->>FV: SessionDetail (rename, turns, files, commits)
  Note over FV: reload on freeflight:changed, and at most 1/s on agent:activity
  FV->>BR: rename(projectId, key, title), then list again
```

Text fallback: the arm switches the project to Free flight, and `ProjectView` mounts the view fresh. The view asks main for the list. Main reads the pull requests, the token totals and the titles. It reads the journal (only new bytes), classifies each session's turns and keeps the all-free sessions. It runs git once per session for the commits and returns the sessions with the unavailable sources. The view sorts them newest first, shows them as intent-style rows in the drawer, and shows the chosen session's detail beside it. A rename writes `.thadeus/sessions.json` and reloads. A rebuilt session or any agent activity triggers a reload, at most once a second for activity.

### Astrometrics: activity to touches to IPC to PulseView to a frame (US-0428, read at `eaa7f031`)

```mermaid
sequenceDiagram
  participant SRC as Hook event / opencode poll / file observer
  participant ES as Agent Event Store
  participant HUB as Pulse Hub (pulse.js)
  participant ST as Pulse Store
  participant IPC as IPC Router
  participant PV as PulseView.jsx
  participant SC as scene.js
  participant CV as canvas
  SRC->>ES: tool start/end (paths from pulsePaths), activity rows
  ES->>HUB: onTouch -> touch(); onActivity -> setAgents(), setActive()
  SRC->>HUB: watcher change (after git check-ignore) -> fileChange()
  HUB->>ST: add(touch): filter touches, re-key file, fade files
  HUB->>HUB: changed(): dirty, one timer (2 s)
  HUB->>ST: snapshot(now): agents, files (folder-grouped past 200), touches (up to 5,000)
  HUB->>IPC: push(projectId, snapshot)
  IPC->>PV: pulse:changed {projectId, snapshot}
  PV->>PV: setSnap -> focusedSnap -> readouts
  PV->>SC: buildScene(focusedSnap) (every touch)
  PV->>PV: draw effect restarts: ring texture if sectors changed, easeLayout
  loop requestAnimationFrame, at most 30 fps, until settled
    PV->>SC: drawFrame(ctx, scene, ring, geo, themes, now, pointer state)
    SC->>CV: clear, scope, ring, marks, names, bolts, spheres, asteroids, flashes, callout
    PV->>SC: isSettled(...) (false while any agent is active)
  end
```

Text fallback: a hook event, the 10 s opencode poll or a file change reaches the Pulse hub, which adds the touch to the project's store (a filter over every kept touch and a walk over every file mark). The hub batches changes and, within 2 s, takes a full snapshot and pushes it as `pulse:changed`. `PulseView` replaces its snapshot, filters it by focus, recomputes the readouts and rebuilds the scene from every touch. The draw effect restarts its loop: it redraws the whole canvas each frame, at most 30 times a second, and stops only when nothing moves, which never happens while an agent is active.

### Opening a project and choosing its views (today, EPIC-14 area)

```mermaid
sequenceDiagram
  participant APP as App.jsx
  participant IPC as IPC Router
  participant PS as projectService
  participant W as watcher
  participant PV as ProjectView
  APP->>IPC: project:open(dir)
  IPC->>PS: detectProject(root)
  PS-->>IPC: {isAidlc, activeSpace, spaces}
  alt isAidlc
    IPC->>W: watchSpace: watchIntents(intents dir, ledger, usage, worktrees)
  else not AI-DLC
    IPC->>W: watchForSetup: watchForAidlc(aidlc/spaces)
  end
  IPC-->>APP: {projectId, root, name, detection}
  APP->>APP: offered views and arm blocks from isAidlc
  APP->>PV: project (with detection), view
  alt isAidlc
    PV->>PV: AidlcProject (useProject: intents, detail, cost)
  else
    PV->>PV: SetupAidlc
  end
  W-->>IPC: aidlc/spaces/<space> appears
  IPC->>APP: project:detected {detection}
```

Text fallback: main detects the project once on open and, by `isAidlc`, starts the intents watcher or a watcher that waits for AI-DLC to appear. The renderer gets the detection with the project and derives the arm's views and the project body from it. When AI-DLC appears later, main re-detects and pushes `project:detected`, and the tab switches to the AI-DLC views. A Spec Kit project would stay on the setup screen today.

### A command typed into the agent terminal (today: Resume and the quick commands)

```mermaid
sequenceDiagram
  participant RB as ResumeButton / QuickSelect
  participant HT as harnesses.js
  participant TC as TerminalContext
  participant TS as runSequence
  participant PTY as pty:write
  RB->>HT: harnessCommand(harness, suffix)
  HT-->>RB: "/aidlc" + suffix, or null (no command for this harness)
  alt same intent as active-intent, or quick command
    RB->>TC: type('agent', cmd, {submit: false})
  else other intent
    RB->>TC: sequence('agent', [{"/aidlc intent <dir>", submit}, {"/aidlc", no submit}])
    TC->>TS: wait for idle, write, wait for echo
  end
  TC->>PTY: write(text [+ Enter])
```

Text fallback: the command text comes only from the harness table's `commands.aidlc`. Resume waits while any agent tab works, asks, runs the active intent, or AI-DLC wrote the audit in the last 10 minutes. It types the command without Enter, or first submits an intent switch for another intent. The quick commands type `/aidlc --status`, `--doctor` or `continue` without Enter. A `/speckit-*` command would take the same `type` path with a second command family in the table.

### Assigning a story to a release (today, US-0606/US-0607)

```mermaid
sequenceDiagram
  participant RV as ReleasesView / ReleasePicker
  participant IPC as IPC Router
  participant PS as planningSync serial(root)
  participant REC as planningRecord
  participant RS as releases.js
  participant FW as writeFileSafe
  participant G as git / gh
  RV->>IPC: features:setRelease {storyId, version, epicHash, overviewHash}
  IPC->>PS: planAction(ctx, action, hashes)
  PS->>REC: addAction (pending)
  alt checkout on target
    PS->>RS: setStoryRelease in root, renderer hashes
  else other branch
    PS->>G: worktree add dash/planning
    PS->>RS: setStoryRelease in worktree, fresh hashes
  end
  RS->>FW: epic, then overview, then plan rows (hash-checked)
  FW-->>RS: ok or conflict
  PS->>G: status, add, commit (doc paths only)
  PS->>REC: markCommitted, or removeActions on conflict/throw
  IPC-->>RV: {ok} or {conflict} or {error}
  IPC->>RV: features:changed (reload)
  IPC->>PS: kick (only when idle): runCycle
  PS->>G: fetch, rebase, push; gh pr on docs branch
  PS->>REC: removeActions (committed)
  IPC->>RV: features:changed if reapplied or pushed
```

Text fallback: the view sends the story, version and the hashes it read. Planning Sync, one call at a time per project, records the action. It then runs it in place (with the view's hashes) or in a worktree on `dash/planning` (with fresh hashes). The Releases Service writes the epic, the overview and the plan rows with hash checks. Planning Sync commits only the doc paths, marks the action committed (or removes it on a conflict or a throw), and answers. Main then sends `features:changed`. When the app is idle, it kicks a cycle that fetches, rebases and pushes (or opens and merges a pull request on the docs branch), then removes the committed actions. The docs watcher sends further `features:changed` 300-800 ms after the writes.

### Live intent update (today)

```mermaid
sequenceDiagram
  participant AG as AI-DLC agent
  participant FS as intents folder
  participant W as watchIntents
  participant IPC as IPC Router
  participant UP as useProject
  AG->>FS: write intents.json, state, audit
  FS-->>W: chokidar events
  W->>IPC: onChange({dirNames, indexChanged}) after 300-800 ms
  IPC->>UP: project:changed
  IPC->>IPC: refreshQuestions (baseline, then only new ids)
  UP->>IPC: getIntents / getIntent
  IPC-->>UP: list, detail
```

Text fallback: the agent writes the files. The watcher debounces and calls the router. The router pushes `project:changed` and recomputes the waiting questions in main, alerting only on ids that are new since the baseline. `useProject` reloads the list and the detail.

### Agent dialog: which page shows (US-0031 area, read at `6ec3546`)

```mermaid
sequenceDiagram
  participant SH as sessionHandoff / onRaw
  participant ES as Agent Event Store
  participant APP as App.jsx
  participant AD as AgentDialog
  SH->>ES: addEvent / replies.add / addHandoff
  ES->>ES: move(state); delete only on ended
  ES->>APP: agentEvents onChanged {projectId, events (every state, byPager)}
  APP->>APP: receiveAgentEvents: fresh shown/timedOut + alertPlan open
  APP->>AD: open=true, events=popupEvents (no page named)
  AD->>AD: page = pageId, else lastIndex (kept from the last close)
  APP->>APP: hasNewQuestion = any non-early page left
  APP->>AD: open=false only when none is left
```

Text fallback: every store change pushes the project's whole list, settled pages included, in `byPager` order (handoff last). The app opens the dialog when a fresh open event arrives, but names no page. The dialog, mounted all along, shows the page it was closed on if that page is still listed, else the same index. The app closes the dialog only when no non-early page is left. Details: `code-quality-assessment.md`, US-0031 notes.

### Agent progress from hook events (US-0214; kept from `0ebb196`, not re-verified)

```mermaid
sequenceDiagram
  participant CC as Claude Code hook
  participant SH as dialog.sh
  participant CH as Agent Channel
  participant AD as Agent Adapters
  participant ES as Agent Event Store
  participant AA as agentActivity reduce
  participant AP as AgentProgress.jsx
  CC->>SH: payload on stdin (kind)
  SH->>CH: events/n.evt (whole payload)
  CH->>ES: onRaw(raw)
  ES->>AD: parse(kind, body)
  AD-->>ES: identifier fields only
  ES->>AA: KIND_ACTIVITY or activity fields
  AA-->>ES: new state (main row or agent row)
  ES->>AP: agent:activity {projectId, rows} after 250 ms
  AP->>AP: hooks current: hook rows replace audit rows
```

Text fallback: each hook runs `dialog.sh`, which writes the payload as an event file. The channel hands it to the event store, which asks the harness adapter to parse it. The adapter keeps only identifier-shaped fields. The store maps the dialog kinds through `KIND_ACTIVITY` (always the main row) and the activity kind through its own fields (the main row or the agent row by `agent_id`). It reduces the state and pushes the project's rows within 250 ms. The view shows those rows in place of the audit rows when every used harness's hooks are current.

### Agent progress today (US-0030 area, read at `0ebb196`, not re-verified)

| Source | Built by | Carries | Refreshed |
|---|---|---|---|
| Audit rows | `loadAgentProgress` over `progressRows` | kind `build`/`review`/`agent`, stage, agent, minutes, plan `steps`, last commit, review findings | `agents:progress` on open, on `refreshKey`, and on a 60 s recheck |
| Hook rows | `createAgentEventStore().activity` over `reduceActivity`/`activityRows` | kind `main`/`agent`, harness, `agentType`, one `state`, `tool`, `reason`, `error`, `sinceMs` | `agentActivity:list` on mount, then `agent:activity` |

`AgentProgress.jsx:183-189` shows hook rows in place of audit rows when the intent is live and every used harness's hooks are current.

### Model change from the Configuration view (kept, not re-verified)

```mermaid
sequenceDiagram
  participant MP as ModelPicker
  participant IPC as IPC Router
  participant MC as Model Choice
  participant EX as runFixed
  MP->>IPC: models:preview({harness, where, agent|preset|group})
  IPC->>MC: buildModelCommand (tables) + --dry-run
  MC->>EX: aidlc config models ... --dry-run
  EX-->>MP: command, dryRun, estimate
  MP->>IPC: models:apply(same change)
  IPC->>MC: aidlc config models ... --yes
  MC-->>IPC: {ok, command, output} or {ok:false, error}
  IPC-->>MP: result (config:changed on success)
```

Text fallback: the picker sends only a change object. Main checks it against the tables and the harness's model list, shows the exact command and its dry run, and runs the `--yes` form on Apply. The output or the error comes back as a value.

### US-0210 building blocks (kept, not re-verified)

| Need | What exists | Gap |
|---|---|---|
| Run the switch | `runFixed`; `modelChoice.run()` returns `{ok, command, output}` or `{ok: false, command, error}` | `buildModelCommand` accepts only `agent \| preset \| group` |
| A new intent appears | `watchSpace` → `indexChanged`; `loadIntentList` gives `scope`, `plan`, `status` | Follow the `startedWith` baseline pattern |
| Ask the person | `AgentDialog`, questions popup, `notify.js` | `window.confirm` is not LCARS |

The US-0303 data sources are listed in `api-documentation.md` section 4.

## US-1412 focused scan addendum

### Architecture Analysis

#### System Overview

The project is an Electron desktop application with a React renderer, a narrow named preload bridge, and a Node main process. The renderer composes AI-DLC and Spec Kit project surfaces while keeping the terminal and shared tools available. For this scan, only the named renderer files and tests were deeply inspected; main/preload implementation is not re-verified here.

#### Architectural Style

Modular desktop monolith split across Electron processes. Renderer views own local selection/tab state and request data through `window.bridge`; shared LCARS components and `theme.css` provide visual primitives.

#### Component Relationships

```mermaid
flowchart LR
  APP[App shell / project arm] --> PV[ProjectView]
  PV -->|framework = speckit, view = specs| SS[SpeckitShell]
  SS --> SP[SpeckitProgress]
  SS --> SF[SpeckitFeatures]
  SF --> SD[SpeckitFeatureDetail]
  SD --> LC[LCARS primitives]
  SF --> AR[ArtifactReader FileView]
  PV -->|framework = aidlc| IL[IntentList]
  PV --> ID[IntentDetail]
  PV --> FF[FreeFlightView]
  IL --> LC
  ID --> LC
  FF --> LC
```

Text fallback: App selects a project view and ProjectView routes Spec Kit's `specs` view to the Spec Kit shell. The shell composes progress and feature navigation/detail. AI-DLC uses an intent list plus intent detail; FreeFlight uses the same drawer/detail family. All share LCARS primitives.

#### Data Flow

- `SpeckitFeatures` loads feature records through `speckitFeatures(projectId)` and reloads for matching `onSpeckitChanged` pushes. It retains a selected folder while present, otherwise selects the active feature.
- `SpeckitProgress` independently loads `getAgentProgress(projectId)` and refreshes on matching agent-event or Spec Kit pushes; queued pushes during a request cause at most one follow-up request.
- Feature records render six derived flow states, completion counts and per-phase tasks. Task checkboxes are disabled/read-only. File links open `FileView` with `editable={false}`.
- `ProjectView` routes based on detected framework, and `App` derives arm views/counts from framework metadata.

#### Key Design Decisions

- Feature selection and feature progress are separate renderer concerns and currently have separate bridge reads.
- Spec Kit detail is selected-feature scoped; the overview has no aggregate progress model in the scanned renderer contract.
- The intent and FreeFlight views use `ListDrawer` plus a content/detail panel; Spec Kit retains a custom two-column grid in a generic `Frame`.
- Preserve read-only behavior for Spec Kit files and use translated text and existing LCARS primitives.

#### Improvement Opportunities

- Make cross-feature progress the primary overview signal and keep per-feature tasks/artifacts available on demand. The exact visual hierarchy and interaction remain a product/design decision.
- Consider aligning overview navigation/detail with the established list/detail composition, while retaining Spec Kit-specific affordances.
- Avoid conflating agent activity with completed feature work: the progress strip describes waiting/active agent information, while feature flow/tasks describe file-derived completion.

### Interaction Diagrams

#### Spec Kit overview load and refresh

```mermaid
sequenceDiagram
  participant U as Person
  participant PV as ProjectView
  participant SS as SpeckitShell
  participant SF as SpeckitFeatures
  participant SP as SpeckitProgress
  participant BR as window.bridge
  U->>PV: choose Spec Kit specs view
  PV->>SS: mount with projectId
  SS->>SF: render feature overview
  SS->>SP: render agent progress
  SF->>BR: speckitFeatures(projectId)
  SP->>BR: getAgentProgress(projectId)
  BR-->>SF: version, features, active feature, file errors
  BR-->>SP: waiting question and active feature progress
  BR-->>SF: onSpeckitChanged for matching project
  SF->>BR: reload feature records
  BR-->>SP: matching Spec Kit or agent-event push
  SP->>BR: coalesced progress refresh
```

Text fallback: selecting the Spec Kit view mounts the shell, whose feature and agent-progress components make independent reads. A Spec Kit change refreshes feature data and progress; an agent event refreshes progress. The feature component preserves selection where possible and otherwise follows the active feature.

#### Select a feature and open an artifact

```mermaid
sequenceDiagram
  participant U as Person
  participant SF as SpeckitFeatures
  participant SD as SpeckitFeatureDetail
  participant FV as ArtifactReader FileView
  participant BR as window.bridge
  U->>SF: select feature row
  SF->>SD: render selected feature data
  SD-->>U: flow, task phases, file links, next command
  U->>SD: select file link
  SD->>SF: onOpenFile(relative path)
  SF->>FV: render editable=false
  FV->>BR: read project file
  BR-->>FV: artifact content
```

Text fallback: selecting a feature displays its file-derived flow and task detail. Selecting an artifact opens the existing reader in read-only mode; the UI does not write Spec Kit files.
