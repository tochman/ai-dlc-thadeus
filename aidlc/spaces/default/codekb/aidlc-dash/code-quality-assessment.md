# Code Quality Assessment

## Tests

### US-1412 Focused Renderer Scan Limits

Read `tests/renderer/SpeckitFeatures.test.jsx`, `SpeckitShell.test.jsx`, `ProjectView.test.jsx`, and `FreeFlightView.test.jsx`; did not execute them. The Spec Kit tests assert that progress precedes features in the shell, that the shell is an LCARS frame/labelled region, and feature-list selection, flow/task display, read-only artifact opening, refreshes, errors, archives, and command behavior. ProjectView tests cover framework routing and that the Spec Kit shell is the first view for Spec Kit projects; FreeFlight tests establish the newer LCARS drawer/detail structure. These are current-behavior checks, not visual layout/pixel tests or approval of the US-1412 target. No tests, builds, screenshots or app runs were performed.

### US-1509 Focused Scan Limits

The scan listed the Free flight tests by name only:
- `tests/renderer/FreeFlightView.test.jsx` (19 cases by grep);
- `tests/main/freeSessions.test.js`, `turnKind.test.js`, `journalBackfill.test.js`, `journal*.test.js`;
- `tests/e2e/freeFlight.spec.js`, `sessionJournal.spec.js`.

It ran no tests, builds or the app, and rendered nothing. jsdom does no layout, so whether the list overlaps the terminal (US-1509 AC3) can only be shown in the built app, which must stay hidden (AC8, `THADEUS_PERF_HIDDEN` as in the Perf Runner).

### US-0428 Focused Scan Limits

The scan listed the Astrometrics tests by name only: `tests/main/pulse.test.js`, `pulseObserver.test.js`, `agentAdaptersPulse.test.js`, `opencodeActivity.test.js`, `teamActivity.test.js`, `perfLib.test.js`; `tests/renderer/PulseView.test.jsx`, `pulseScene.test.jsx`. It ran no tests, builds, perf runs or the app. The renderer tests run in jsdom, which has no layout and no real canvas raster, so they can check what is drawn but never what it costs.

### US-0807 Focused Scan Limits

The scan inspected the `tests/main/` and `tests/renderer/` directory contents only. It ran no tests, builds, or application programs, and opened no test files. Test coverage, CI, lint, and formatting notes below are retained from earlier scans and were not re-verified for this intent.

- **Runner**: vitest 5.1.0 with three projects. `main` runs in node (`tests/main/**/*.test.js`). `scripts` runs the timed hook-script tests. `renderer` runs in jsdom with Swedish i18n (`tests/renderer/**/*.test.jsx`).
- **Size**: 85 entries in `tests/main` and 50 in `tests/renderer` at `2b5d6a4`. No tests were run in this scan.
- **Coverage**: v8, with an 80% line floor across `src/**` (`vitest.config.mjs`). CI runs `npx vitest run tests/ --coverage`.
- **Tests near US-0608** (skimmed by name and grep):
  - `tests/main/planningSync.test.js` runs real git in a temp folder with a local bare `origin`. It covers a story branch left byte for byte, an in-place commit and push on main, several actions in one push, agent edits on main versus a story branch, a refusing commit hook, a rebase onto a moved main, a rebase conflict, protected main with and without gh, offline and refused pushes, record removal only after the push, re-apply after `git checkout -- <files>`, no origin, and the scheduler.
  - `planningRecord.test.js`, `releases.test.js` (one stale-hash conflict, `:248`), `releasesPlan.test.js`, `releaseVersion.test.js`, `features.test.js`, `fileWrite.test.js`.
  - `tests/renderer/FeaturesView.test.jsx` (mocks the bridge; 14 planning references) and `useFeatures.test.jsx`.
  - Not covered: two actions in quick succession from the view, a reload that arrives mid-action or out of order, a pick queued behind a push, git lock contention, two app instances, the story-detail picker after a pick, and any run of the built app. So the story's "every test mocks git" holds for the IPC and renderer layers, not for `planningSync`.
- **Tests near US-0031** (by name): `tests/renderer/AgentDialog.test.jsx` (65 cases; `:259` pins BR2.1, page stays and "+n nya"), `AgentDialogHandoff.test.jsx` (8), `tests/main/agentEvents.test.js` (63), `agentOrder.test.js` (5). No case closes and reopens the dialog, or keeps a settled page in the list.
- **Tests near US-0030 and US-0210** (kept): `agentActivity.test.js`, `agentProgress*.test.js`, `agentEvents*.test.js`, `AgentProgress.test.jsx`, `TokenDetail.test.jsx`; `modelChoice.test.js`, `settings.test.js`, `watcher.test.js`, `ipc.test.js`, `ProjectSettingsView.test.jsx`, `useProject.test.jsx`, `noNativeTitle.test.jsx`.

## Lint, Format, CI

| Check | State |
|---|---|
| ESLint 9 flat config | in CI (`npx eslint .`) |
| Prettier | in CI (`npx prettier --check .`) |
| Secret scan | gitleaks on every PR commit |
| Build | mac universal dmg and Linux deb on every PR, after `verify` |
| End-to-end | Playwright `tests/e2e` exists (US-0608, per `team.md`; the workflow was not re-read in this run). The `39a3dbf` note "none" is out of date. |
| Perf | `npm run perf` (`scripts/perf.mjs`), local only; not seen in CI |

`team.md` now records coverage, ESLint and Prettier as set up; the older note that it said "not set up yet" is out of date.

## Quality Ratings

| Aspect | Rating | Evidence |
|---|---|---|
| Naming clarity | good | intent-revealing names; story ids in the headers |
| Function size | fair | most functions are small; `ipc.js` (1300 lines), `agentHooks.js` (864), `FeaturesView.jsx` (758), `agentEvents.js` (569), `AgentDialog.jsx` (775) are large; `pulse/scene.js` is 2146 lines in one module |
| Error handling | good | never-throw readers, results as values, refused commits unstaged again, worktrees removed in `finally`; but see note 3 below for a throw after a write |
| Input validation | good | story ids, versions and branch names checked before git runs; `safeArg`; no shell |
| Test presence | good | real-git planning tests; pure parsers; an injectable `exec` |
| Duplication | fair | the project-settings field list repeats; the docs are loaded several times per action (`fingerprint`, `freshHashes`, `setStoryRelease`, `currentReleases`) |
| Dead code | good | no TODO/FIXME in the scanned files |

## Technical Debt

- `ponytail:` comments in the scanned files:
  - `planningSync.js:20`: a fixed `dash/planning` and a fixed `main`;
  - `planningSync.js:211`: one operation at a time per project, per process;
  - `planningSync.js:301`: a checked-out target only fast-forwards after a rebase;
  - `planningSync.js:323`: the docs branch is not deleted after its pull request merges;
  - `planningRecord.js:38`: one record write queue for every project;
  - `releases.js:41`: the epic and the overview are two writes;
  - `releases.js:139`: delete checks the hash, then unlinks;
  - `FeaturesView.jsx:300`: a successful write unlocks only on a reload;
  - `parsers/releases.js:53`: a segment naming several stories is left alone;
  - `ipc.js:563`: "an agent is running" is read from AI-DLC writes;
  - `fileWrite.js:95`: no fsync before rename;
  - EPIC-14 area (`90031e2`): `projectService.js:18` (unbounded caches), `tokenReadings.js:66` (no lock), `tokenHistory.js:100`, `:117`, `ipc.js:254` (`.git/HEAD` only at the root), `ResumeButton.jsx:12` (10-minute quiet rule);
  - Free flight area (`6ea7890`): `FreeFlightView.jsx:158` (one reload a second), `freeSessions.js:20` (the cache never shrinks), `:167` (a pool of four reads), `:259` (titles written without a lock); `ipc.js` `startBackfill` (two windows, two backfills);
  - Astrometrics area (`eaa7f031`): `PulseView.jsx:201`, `:258`, `:311`; `pulse.js:208`; `watcher.js:117`; `scene.js` (many, for example `:347`, `:407`, `:733`, `:912`, `:1195`, `:1241`, `:1504`, `:1672`, `:1816`);
  - kept from earlier scans: `parsers/agentProgress.js:69`, `projectService.js:158`, `agentEvents.js:345-347`, `agentAdapters.js:320`, `settings.js` (200 roots), `modelChoice.js` (alias price).
- `.thadeus/tokens/<intent>.json` is written into the project and shows as untracked (US-0609).

## Brownfield Notes for US-1509 (Free flight, read at `6ea7890`)

The design gaps, row by row, are in `component-inventory.md` ("Free flight vs the intents list"). These are the code facts behind them, and what a rebuild must keep.

1. **Borrowed classes.** The detail uses `setup-actions`, `refresh-list`, `refresh-error`, `btn` and `btn-link` from the setup and Refresh panels, plus a bare `<input>` and `<a>` (`FreeFlightView.jsx:57-104`). The LCARS rules (`theme.css:1-30`) say pills are actions, blocks are navigation, and there are no boxed cards.
2. **Turns carry nothing to show.** The list holds only sessions whose every turn is `free` (`freeSessions.js:304`), so the turn list repeats one "Free" chip. The summary keeps per turn only `name`, `turn`, `atMs`, `command`, `shard` and `reason` for its first, asking and last lines (`RULE_FIELDS`, `:108`). It has no per-turn files, tool counts or duration. A detail with "its turns" (AC5) needs a turn start and end time at most, from the kept `atMs`. More than that needs new summary fields, the index version raised, and the US-1501 privacy test kept.
3. **Files include reads.** `addLine` adds every `path` (`:122`), and the hook journal writes paths for reads too. AC4 ("first changed file") needs a write mark per path, which neither the journal summary nor `compactLine` keeps.
4. **Rebuilt sessions are thin.** Backfilled lines have no `path` and no `git` (`journalBackfill.js:65-150`). A rebuilt row has no files, branch or commits; only the time, the tool and the turns.
5. **Reload cost.** Each `freeflight:list` fetches merged pull requests through the platform and runs one `git` per session (`ipc.js:759`, `freeSessions.js:305`). The view calls it up to once a second while any session of the project is active (`FreeFlightView.jsx:158-165`), and on every mount (it remounts on each switch).
6. **Re-renders.** Rows are not memoised, and `newestFirst` makes a new array each render. The intents list memoises rows (US-0428 trace).
7. **Keep.**
   - Cost only from `free-<key>` (AC6); the total over the listed sessions only (US-1507 FR8).
   - Titles in `.thadeus/sessions.json` (200 characters, trimmed).
   - Files open in the app's editor (`useEditor().open`).
   - The `free-flight-*` test ids, or update the tests first (TDD, AC8).
   - Every text through `t()` in both locales, with no emojis or raw markdown (AC7, `i18nKeys.test.js`).
   - No native `title=` (`noNativeTitle.test.jsx`).
   - Status never shown by colour alone.
   - Visual changes behind a switch until the rendered pictures are approved (story notes).

## Astrometrics Performance Notes (US-0428, read at `eaa7f031`)

Read from the code only; nothing was measured. These are the likely costs, ranked by how often they run. The data path is in `architecture.md`.

1. **The loop never rests while any agent is active.** `busy()` is true while an agent is active (`scene.js:1174`), so `isSettled` stays false and the 30 fps loop (`PulseView.jsx:52`, `FRAME_MS = 33`) runs for the whole session, not only during motion.
2. **Per frame, GPU-heavy drawing** (every frame redraws everything):
   - `shadowBlur` on every file mark (`scene.js:635-638`), asteroid tails and rocks (`:1996`, `:2005`), the flat ring (`shadowBlur` 18, `:1272-1278`) and every sphere glyph (`shadowBlur` 2, `:1058-1083`);
   - each link bolt: about 34 radial-gradient blobs plus about 12 root segments drawn twice with blur (`strokeBolt`, `:1530-1572`), up to `FLASH_CAP = 8` bolts, each in its own even-odd clip (`:1859-1869`), with `boltPath` rebuilt every frame;
   - each sphere: about 6 gradients, the `fbm` wireframe math (`:791-800`, cached per sphere in `netCache`, never pruned), and per glyph a `save`/`transform`/`fillText` plus an uncached `measureText` at 100 px (`:1072`);
   - file names: filter, sort and a `measureText` loop per frame (`:648-652`).
   - Tilt or zoom changes the tilted-ring cache key, so every drag or wheel frame makes a new offscreen canvas and re-stamps 192 triangles (`:1254-1265`, `:1286-1293`).
3. **Per snapshot and per pointer move (React):** `buildScene` reruns on each `pulse:changed` (`PulseView.jsx:169`) and sorts up to 5,000 touches; `readouts` runs on every render (`:435`); `setHover` with a new object on every pointer move (`:402`) re-renders the view, and the tooltip re-filters every touch (`:176-197`); `hitTest` scans every file (`scene.js:466-469`). A `MutationObserver` on the whole document with `subtree` (`PulseView.jsx:267-268`) re-measures on any DOM change anywhere, including the terminal's.
4. **Main and IPC:** `store.add` filters all touches and walks all files per call (`pulse.js:29`, `:36`), so a burst of N touches costs about N x 5,000; `snapshot` reduces once per agent (`:45`). The hub pushes the full snapshot (up to 5,000 touches, structured-cloned) every 2 s while dirty, whether Astrometrics is shown or not. The file observer runs one `git check-ignore` process per changed file (`watcher.js`). opencode projects re-map the whole stored timeline every 10 s (`ipc.js:1224`, `opencodeActivity.js`).
5. **What `scripts/perf.mjs` cannot see:**
   - frame time is JS only, from the first `clearRect` to a microtask (`perf.mjs:183-196`); canvas raster, compositing and `shadowBlur` happen later in the GPU process;
   - CPU is sampled only for `type === 'Tab'` (`:169`), so the GPU process and the main process are never measured;
   - `feedPulse` replaces `pulse:list` and pushes synthetic snapshots (`:94-102`), so the hub, `store.add`, the observer, `git check-ignore` and the opencode poll are bypassed; its 400 marks are sent ungrouped, while the real hub folds anything past `GROUP_LIMIT = 200` into folder marks, so HEAVY draws more marks than the app ever would;
   - the window is hidden and unthrottled, at device scale 2; the real app is visible, with a real size, a terminal and other views mounted;
   - runs are 10 to 15 s, so growth over a long session (caches, history up to 15 min, `netCache`) is not seen.
   A profile of the running app (Chromium tracing with the GPU process, plus main-process CPU) is needed to rank these.

## Brownfield Notes for EPIC-14 (read at `90031e2`)

1. **One boolean, many readers.** `detection.isAidlc` (`projectService.js:49-58`) is read in `ipc.js:766`, `menu.js:35`, `App.jsx:398-665` and `ProjectView.jsx:293-482`. The `offered` table is written twice (`App.jsx:401`, `ProjectView.jsx:360`) and must stay equal. `tests/main/menu.test.js`, `ipc.test.js`, `projectService.test.js` and `tests/renderer/AppShell.test.jsx`, `ProjectView.test.jsx`, `SetupAidlc.test.jsx` name `isAidlc`, so they will change.
2. **A Spec Kit project today is "not AI-DLC".** It shows the AI-DLC setup screen, and `watchForSetup` waits for `aidlc/spaces/` for ever (`watcher.js:219`). US-1401's fallback ("only `.specify/` is Spec Kit; `aidlc/spaces/` alone or with `.specify/` is AI-DLC") belongs in `detectProject`.
3. **Intent-keyed paths that break without a space.**
   - `agents:progress` throws through `assertName(p.space)` (`agentProgress.js:59`).
   - `agents:working` and `refreshQuestions` return nothing, quietly.
   - `loadHandoffInputs` gives `[]`, so the handoff's stage boundary never fires.
   - US-1410 asks for an explicit "cannot tell" in these cases, not an empty state.
4. **Token readings have no source in Spec Kit.**
   - They are written only from AI-DLC's usage ledger per in-flight intent (`ipc.js:821-826`).
   - The history rebuild needs the ledger's transcript list and the audit's stage windows (`tokenHistory.js:127-155`).
   - US-1409 needs another source, for example the Claude Code transcripts under `~/.claude/projects` (already read there, through `insideDir`) or the hook `usage` signal from opencode (`agentAdapters.js:250`). The file name pattern `^[\w.-]+$` already fits Spec Kit feature folders.
5. **Settings are per machine.** `projectSettings` is keyed by the real root in `userData` (`settings.js:141`), so US-1408's framework file is new. A new project key has to be added in three places (`sanitizeProject`, `setProjectSettings`, `ipc.js:1298-1310`).
6. **Commands.** Only `commands.aidlc` exists (`harnesses.js:17`, `:32`), and `harnessCommand` reads only that key. Spec Kit's invocation differs per integration (US-1403 AC3), so the family must be per harness. Resume's intent-switch sequence is AI-DLC-only.
7. **Harness detection on opencode.** opencode counts as installed only by AI-DLC's files (`harnesses.js:31`). In a Spec Kit project with only opencode, `harnessProblem` can stay silent when nothing at all is detected, but it says "not installed" when Claude Code's `.claude/` exists.
8. **Editor.** `.claude/` (where Spec Kit's Claude commands land) is engine-owned and read-only in the editor. `.specify/memory/constitution.md` and `specs/` are editable (US-1404 needs that).
9. **Keep.** The AI-DLC path must open exactly as today (US-1401 AC1). Nothing may be written in `.specify/` or `specs/` (US-1402, US-1409). Every new text goes through `t()` in both locales, in the LCARS look, and through LCARS dialogs rather than `window.confirm` (which `confirmHarnessSwitch` still uses).

## Brownfield Notes for US-0031 (read at `6ec3546`)

1. **No page is chosen on open.** `AgentDialog` stays mounted (`App.jsx:741`), so `pageId`/`lastIndex` (`AgentDialog.jsx:559-565`, written back at `:587-590`) survive close and reopen. Only a `focus` (`:598-601`) or Previous/Next changes them; the `[open]` effect (`:603-611`) does not. `receiveAgentEvents` (`App.jsx:222-229`) opens the dialog without naming the fresh event. The "+n nya" snapshot (`:593-595`) also survives, so the new page shows only as "+1 ny".
2. **Settled pages stay in the list.** `move` deletes only on `ended` (`agentEvents.js:146-157`); `list` returns every state (`:133-137`). A question in `sent`/`handedBack`, a reply in `stale`, a handoff in `waiting` stay. A settled question ends only on the harness's answered event (`:232-239`), a newer non-reply event of the session (`:197`) or the session's end (`:400`); a reply (`:322`) and `addHandoff` (`:496`) do not end it.
3. **The handoff ranks last** (`agentOrder.js:6`), so the index fallback lands on older pages first. This is why the stale page shows mostly at the compact / fresh-session moment.
4. **The dialog cannot close by itself while a settled page is left:** `hasNewQuestion` (`App.jsx:258`) counts every non-early page.
5. **Keep:** BR2.1 (a live page being read stays put, `AgentDialog.test.jsx:259`); audit pages have no store state and count as open; a KEPT `ended` page lingers 3 s for its status line on purpose; a newer handoff offer replaces the old one silently (`agentEvents.js:496`).

## Brownfield Notes for US-0608

1. **What is kept today.** Only the three release-list kinds are kept (`planningRecord.js:9`). An editor save (`ipc.js:1008` → `writeFileSafe`), an agent's write in a terminal and a marker or criterion edit are held by nothing. The docs watcher (`ipc.js:308-329`) sees them but only reloads the view. On the target branch, the next cycle's `commitIn` sweeps them into a commit with the next action's subject, or into `docs: update the feature docs`. On a story branch they stay in the story's tree, because `commitActions` returns early when there are no actions (`planningSync.js:207`).
2. **The intermittent assignment error: out-of-date hashes (most likely).** This happens on the in-place path only, with the checkout on `main` (or the docs branch). `commitActions` passes the renderer's hashes when `inPlace` (`:195`), and `applyAction` uses them for the first story (`:71`). `writeFileSafe` then refuses a file whose sha256 changed (`fileWrite.js:82-85`), and the view says "the file changed" (`features.release.conflict`). The hashes go out of date because:
   - `features:changed` comes several times per action: from `planningAction` (`ipc.js:600`), from the docs watcher 300-800 ms after each write, and from the kick's cycle after a push (`ipc.js:574`);
   - `ReleasesView` unlocks on any new `features` (`FeaturesView.jsx:301`), so a watcher reload from action A can unlock the list while action B is still running, or queued behind a push in `serial`;
   - `loadDocs` has no request id (`useFeatures.js:31-40`), so an older reply can land last;
   - `ReleasePicker` has no lock at all (`:110-136`);
   - the cycle's `merge --ff-only` (`planningSync.js:303`) can change the checkout's files after a rebase onto a newer `origin/main`.
   A test can reproduce it: two `planAction` calls on main, the second with the hashes read before the first.
3. **A conflict after a partial write.** `setStoryRelease` writes the epic, then the overview, then the plan rows (`releases.js:54-63`). A refused overview, or a throw from a plan-row write, leaves the epic changed. `planAction` then removes the action (`planningSync.js:234-241`). A throw from `git status`/`add` inside `commitIn` (for example `index.lock`) does the same after the files are written. The stray change is later committed under another subject, or never in the record.
4. **git contention in the person's checkout.** In-place commits share `.git/index` with the agent terminal, an editor's git and the person. A held `index.lock` makes `add`/`commit` fail as `{kind: 'commit'}`, or makes `git status` throw. Worktree add and remove also lock `.git/worktrees`.
5. **Two app instances on one repo** (a dev build and the installed app). They have different `userData`, so different records and worktree folders, but the same `dash/planning` branch. `worktree add` then fails with "already used by worktree", and `serial` cannot see across processes (`:211`). Both also push.
6. **Why the waiting changes never show.**
   - `PlanningSync` reads the status only on mount and on a `features` change (`FeaturesView.jsx:220-231`), and renders nothing at `pending === 0`.
   - When idle, `planning.kick` pushes right after the action (`ipc.js:601`), so the count is non-zero only for seconds.
   - When busy, the count is right after the action, but a tick's push, error or new count reaches the view only if the tick re-applied or pushed (`ipc.js:574`); a failed tick sends nothing.
   - Only the three kinds are counted (note 1). The block lives only in the Releases tab, not beside the story-detail picker.
   - On a story branch the action lands on `dash/planning` and the checkout never shows it (`planningSync.js:206-208`). So the list shows neither the change nor, once pushed, any count.
7. **Target and protection.** `protectedMain` is learned once (`gh api`) or from a refused push, and stored in the record. The docs branch is `planningBranch` or `docs/planning`. The pull request is squash-merged at once; the branch is kept.
8. **UI rules.** Every new text needs keys in both locale files under `features.planning.*`, in the LCARS look, and never colour alone. The tests read `planning-sync`, `planning-pending`, `planning-push-now`, `planning-error`, `releases-add-story`, `releases-remove-story` and `features-view-release-picker`.
9. **End-to-end tests are new.** Nothing builds or launches the app in CI. Playwright `_electron.launch` needs a dev dependency, `electron-vite build` (the `out/` entry in `package.json` `main`), `xvfb-run` on ubuntu, and a temp repo with a bare origin. The temp repo can follow the `planningSync.test.js` setup (`git -c init.defaultBranch=main`, `init --bare`). `node-pty`'s postinstall rebuild runs in `npm ci` already.

## Brownfield Notes for US-0030 (kept from `0ebb196`, not re-verified)

1. A permission wait sticks on the main row: dialog kinds carry no agent id (`agentEvents.js:26-33`), and only a later event on that row clears it.
2. The step count disappears when the hooks are current: `AgentProgress.jsx:183-189` swaps the audit rows for the hook rows.
3. No words for the tool call or the task: the adapter drops everything that is not identifier-shaped (`agentAdapters.js:269-301`).
4. Pair a task to its agent row by the Agent tool's `tool_use_id`, or by order [assumption].
5. Rows carry `sinceMs` but not `lastMs`; let the view age every state.
6. New texts under `tokenDetail.progress`; tests read `agent-progress-main`, `agent-progress-agent`, `agent-progress-state`.

## Brownfield Notes for US-0210 (kept, not re-verified)

- A saved AI-DLC profile is efforts per group, not models.
- New intent detection needs a baseline like `refreshQuestions`'s `startedWith`; take the plan from `plan ?? scope`.
- End detection uses `inProgress()` plus `missingOnDisk`.
- The question must be an LCARS dialog, not `window.confirm`.

## Brownfield Notes for US-0303 (kept, not re-verified)

`runtime-graph.json` is git-ignored; the shards are per machine; missing is not empty; repeated stages sum their runs; story history from `git log` is often a zero span after a squash merge; a shallow clone has no tag dates.

## US-1412 focused scan addendum

### US-1412 focused scan

- **Naming clarity: good.** Focused views and bridge calls are feature-oriented and identifiable.
- **Responsibility: good/fair.** Progress and feature data are separate; `SpeckitFeatures` owns loading, selection, filtering, metadata and detail composition, while `SpeckitFeatureDetail` renders dense selected-feature content.
- **Error handling: fair/good.** Feature load errors and file-level errors are surfaced; progress failures are logged and surfaced as an alert state.
- **Test presence: good for current behavior.** Four focused renderer test files cover component behavior and routing. They assert the current shell order and do not establish the target redesign.
- **Accessibility/style signals: good.** Labelled region/list, keyboard-focusable controls, translated text, read-only task checkboxes, and existing LCARS primitives are present.
- **Visual validation: not performed.** No tests, builds, screenshots or application programs were run, as instructed.

### Risks and follow-up

1. The current shell test requires progress before features; a redesign that changes hierarchy must intentionally update this assertion.
2. The overview lacks an aggregate feature-completion model; any new summary should state its source/counting semantics and remain distinct from agent activity.
3. Keep task and artifact detail discoverable without making the overview perpetually dense; retain read-only artifact behavior.
4. Compare layout in the actual app after design approval; jsdom tests cannot establish visual hierarchy or responsive fit.

Broader historical quality notes are preserved in the durable CodeKB and were not re-verified.
