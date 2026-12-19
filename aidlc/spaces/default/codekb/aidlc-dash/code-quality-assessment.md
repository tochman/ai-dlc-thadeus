# Code Quality Assessment

## Tests

### US-1510 Focused Scan Limits

Read these eight test files, ran none of them, and ran no build, program or renderer:

| File | Cases | Lines | What it pins |
|---|---|---|---|
| `tests/main/freeSessions.test.js` | 64 | 841 | The exclusion rule (`:111-139`: one AI-DLC, one Spec Kit or one carry turn leaves the session out; no turns leaves it out), the per-range commit cache (`:200-242`), summary/index equivalence (`:664-680`), titles, per-turn costs, `promotedTo`, `sub`. |
| `tests/main/freeShare.test.js` | 10 | 94 | Week bucketing, partial weeks, days, cost sums. |
| `tests/main/freeShareCache.test.js` | 11 | 191 | The per-journal turn cache and its loop-back. |
| `tests/main/turnKind.test.js` | 21 | 209 | Rule order (`command`, `audit`, `shard`, `carry`, `session`, `free`), `subOf`, the groupings. |
| `tests/main/journal.test.js` | 19 | 262 | The `FIELDS` whitelist, turn edges with `git`, the 5 MB cap, the 90-day prune. |
| `tests/main/auditTurns.test.js` | 5 | 84 | Audit `HUMAN_TURN`/`HOST_TURN` extraction and time sorting. |
| `tests/renderer/FreeFlightView.test.jsx` | 40 | 606 | Rows, detail tabs, promote menu, share block, `filterSessions` behaviour, reload rules. |
| `tests/e2e/freeFlight.spec.js` | 3 | 274 | The built app's list, detail and promote flow. |

Gaps these tests leave for a US-1510 change:
- No case asserts anything about session *size*, tool count, duration or investigation, because no such notion exists in the code.
- No case covers the share and the list returning the same session set, so a qualification rule that changes one and not the other would pass every current test.
- `journalPrivacy.test.js`, `journalGit.test.js`, `journalSetting.test.js` and `journalBackfill.test.js` sit beside `journal.test.js` and were not read this run; they constrain any new journal field.

### US-1412 Focused Renderer Scan Limits

Read `tests/renderer/SpeckitFeatures.test.jsx`, `SpeckitShell.test.jsx`, `ProjectView.test.jsx`, and `FreeFlightView.test.jsx`; did not execute them. The Spec Kit tests assert that progress precedes features in the shell, that the shell is an LCARS frame/labelled region, and feature-list selection, flow/task display, read-only artifact opening, refreshes, errors, archives, and command behavior. ProjectView tests cover framework routing and that the Spec Kit shell is the first view for Spec Kit projects. These are current-behavior checks, not visual layout/pixel tests or approval of the US-1412 target.

### US-1509 Focused Scan Limits

The `6ea7890` scan listed the Free flight tests by name only. It ran no tests, builds or the app, and rendered nothing. jsdom does no layout, so whether the list overlaps the terminal (US-1509 AC3) can only be shown in the built app, which must stay hidden (AC8, `THADDEUS_PERF_HIDDEN` as in the Perf Runner).

### US-0428 Focused Scan Limits

The scan listed the Astrometrics tests by name only: `tests/main/pulse.test.js`, `pulseObserver.test.js`, `agentAdaptersPulse.test.js`, `opencodeActivity.test.js`, `teamActivity.test.js`, `perfLib.test.js`; `tests/renderer/PulseView.test.jsx`, `pulseScene.test.jsx`. It ran no tests, builds, perf runs or the app. The renderer tests run in jsdom, which has no layout and no real canvas raster, so they can check what is drawn but never what it costs.

### US-0807 Focused Scan Limits

The scan inspected the `tests/main/` and `tests/renderer/` directory contents only. It ran no tests, builds, or application programs, and opened no test files. Test coverage, CI, lint, and formatting notes below are retained from earlier scans and were not re-verified for that intent.

- **Runner**: vitest 5.1.0 with three projects. `main` runs in node (`tests/main/**/*.test.js`). `scripts` runs the timed hook-script tests. `renderer` runs in jsdom with Swedish i18n (`tests/renderer/**/*.test.jsx`).
- **Size**: 85 entries in `tests/main` and 50 in `tests/renderer` at `2b5d6a4`. No tests were run in this scan.
- **Coverage**: v8, with an 80% line floor across `src/**` (`vitest.config.mjs`). CI runs `npx vitest run tests/ --coverage`.
- **Tests near US-0608** (skimmed by name and grep):
  - `tests/main/planningSync.test.js` runs real git in a temp folder with a local bare `origin`. It covers a story branch left byte for byte, an in-place commit and push on main, several actions in one push, agent edits on main versus a story branch, a refusing commit hook, a rebase onto a moved main, a rebase conflict, protected main with and without gh, offline and refused pushes, record removal only after the push, re-apply after `git checkout -- <files>`, no origin, and the scheduler.
  - `planningRecord.test.js`, `releases.test.js` (one stale-hash conflict, `:248`), `releasesPlan.test.js`, `releaseVersion.test.js`, `features.test.js`, `fileWrite.test.js`.
  - `tests/renderer/FeaturesView.test.jsx` (mocks the bridge; 14 planning references) and `useFeatures.test.jsx`.
  - Not covered: two actions in quick succession from the view, a reload that arrives mid-action or out of order, a pick queued behind a push, git lock contention, two app instances, the story-detail picker after a pick, and any run of the built app.
- **Tests near US-0031** (by name): `tests/renderer/AgentDialog.test.jsx` (65 cases; `:259` pins BR2.1), `AgentDialogHandoff.test.jsx` (8), `tests/main/agentEvents.test.js` (63), `agentOrder.test.js` (5). No case closes and reopens the dialog, or keeps a settled page in the list.
- **Tests near US-0030 and US-0210** (kept): `agentActivity.test.js`, `agentProgress*.test.js`, `agentEvents*.test.js`, `AgentProgress.test.jsx`, `TokenDetail.test.jsx`; `modelChoice.test.js`, `settings.test.js`, `watcher.test.js`, `ipc.test.js`, `ProjectSettingsView.test.jsx`, `useProject.test.jsx`, `noNativeTitle.test.jsx`.

## Lint, Format, CI

| Check | State |
|---|---|
| ESLint 9 flat config | in CI (`npx eslint .`) |
| Prettier | in CI (`npx prettier --check .`) |
| Secret scan | gitleaks on every PR commit |
| Build | mac universal dmg and Linux deb on every PR, after `verify` |
| End-to-end | Playwright `tests/e2e` exists (US-0608, per `team.md`; the workflow was not re-read in this run). |
| Perf | `npm run perf` (`scripts/perf.mjs`), local only; not seen in CI |

`team.md` records coverage, ESLint and Prettier as set up; the older note that it said "not set up yet" is out of date.

## Quality Ratings

| Aspect | Rating | Evidence |
|---|---|---|
| Naming clarity | good | intent-revealing names; story ids in the headers; Free flight's `filterSessions`, `sortSessions`, `rowTitle` say what they do |
| Function size | fair | most functions are small; `ipc.js` (~2,400 lines), `agentHooks.js` (864), `FeaturesView.jsx` (758), `agentEvents.js` (569), `AgentDialog.jsx` (775), `FreeFlightView.jsx` (701) are large; `pulse/scene.js` is 2146 lines in one module |
| Error handling | good | never-throw readers, results as values, refused commits unstaged again, worktrees removed in `finally`; Free flight logs and degrades (`askRange`, `readingsOf`, `readTitles`); but see note 3 under US-0608 for a throw after a write |
| Input validation | good | story ids, versions, branch names and session keys checked before I/O (`KEY`, `HASH`, `safeArg`); no shell |
| Test presence | good | 64 cases on the exclusion and the cache alone; pure modules (`turnKind`, `freeShare`, `journalSpans`) tested without I/O; an injectable `exec` |
| Duplication | fair | the project-settings field list repeats; the docs are loaded several times per action; `freeflight:list` and `freeflight:share` each build the turn set their own way |
| Dead code | good | no TODO/FIXME in the scanned files |

## Technical Debt

- `ponytail:` comments in the scanned files:
  - `planningSync.js:20`, `:211`, `:301`, `:323`; `planningRecord.js:38`; `releases.js:41`, `:139`; `FeaturesView.jsx:300`; `parsers/releases.js:53`; `ipc.js:563`; `fileWrite.js:95`;
  - EPIC-14 area (`90031e2`): `projectService.js:18`, `tokenReadings.js:66`, `tokenHistory.js:100`, `:117`, `ipc.js:254`, `ResumeButton.jsx:12`;
  - Free flight area (current source): `FreeFlightView.jsx` (one reload a second while a session writes), `freeSessions.js` (the commit cache never shrinks past `COMMITS_CAP = 2000`; a pool of `GIT_POOL = 8` git processes; titles read-modify-written without a lock; per-turn costs read only the session's current bucket), `ipc.js` `startBackfill` (two windows, two backfills);
  - Astrometrics area (`eaa7f031`): `PulseView.jsx:201`, `:258`, `:311`; `pulse.js:208`; `watcher.js:117`; `scene.js` (many);
  - kept from earlier scans: `parsers/agentProgress.js:69`, `projectService.js:158`, `agentEvents.js:345-347`, `agentAdapters.js:320`, `settings.js` (200 roots), `modelChoice.js` (alias price).
- `.thadeus/tokens/<intent>.json` is written into the project and shows as untracked (US-0609).

## Brownfield Notes for US-1509 (Free flight, updated to the current source)

The design gaps, row by row, are in `component-inventory.md` ("Free flight vs the intents list"). These are the code facts behind them, and what a rebuild must keep.

1. **Borrowed classes — fixed in the rebuild.** `FreeFlightView` now renders its own `.project-mode > .project-body` with `intents-col` + `.content`, `ListDrawer`, `intent-rows`, `intent-df` and `intent-park`, the same family the intents view uses. The old `setup-actions`/`refresh-list`/bare `<input>` borrowing is gone.
2. **Turns still carry nothing to show.** The list holds only sessions whose every turn is `free`, so the turn list repeats one "Free" chip. The summary keeps per turn only `name`, `turn`, `atMs`, `command`, `shard`, `reason` and `prompt` (`RULE_FIELDS`). It has no per-turn files, tool counts or duration. `turnListOf` adds a start time and, when a reading falls inside the turn, a cost. More than that needs new summary fields, the index version raised (`INDEX_VERSION = 3`), and the US-1501 privacy test kept.
3. **Files include reads.** `addLine` adds every `path`, and the hook journal writes paths for reads too. `changedFiles` is the same union plus the commits' files, not a write-only set.
4. **Rebuilt sessions are thin.** Backfilled lines have no `path` and no `git`; a rebuilt row has no files, branch or commits, only the time, the tool and the turns.
5. **Reload cost.** Each `freeflight:list` reads the merged pull requests through the platform (cached once a minute) and runs git per session, though each commit range is cached. The view calls it up to once a second while any session of the project is active, and once per showing.
6. **Re-renders.** Rows are memoised now (`memoByValue` `FreeRow`), but `sortSessions` and `filterSessions` make new arrays each render.
7. **Keep.**
   - Cost only from `free-<key>`; the total over the listed sessions only, and a `sub === 'stories'` session left out of it.
   - Titles in `.thadeus/sessions.json` (200 characters, trimmed).
   - Files open in the app's editor (`useEditor().open`).
   - The `free-flight-*` test ids, or update the tests first (TDD).
   - Every text through `t()` in both locales, with no emojis or raw markdown (`i18nKeys.test.js`).
   - No native `title=` (`noNativeTitle.test.jsx`).
   - Status never shown by colour alone.
   - Visual changes behind a switch until the rendered pictures are approved.

## Astrometrics Performance Notes (US-0428, read at `eaa7f031`)

Read from the code only; nothing was measured. These are the likely costs, ranked by how often they run. The data path is in `architecture.md`.

1. **The loop never rests while any agent is active.** `busy()` is true while an agent is active (`scene.js:1174`), so `isSettled` stays false and the 30 fps loop (`PulseView.jsx:52`, `FRAME_MS = 33`) runs for the whole session, not only during motion.
2. **Per frame, GPU-heavy drawing** (every frame redraws everything): `shadowBlur` on every file mark, asteroid tails, the flat ring and every sphere glyph; each link bolt about 34 radial-gradient blobs plus about 12 root segments drawn twice with blur, up to `FLASH_CAP = 8` bolts each in its own even-odd clip, with `boltPath` rebuilt every frame; each sphere about 6 gradients plus the `fbm` wireframe math (cached per sphere in `netCache`, never pruned) and an uncached `measureText` per glyph; file names filtered, sorted and measured per frame; tilt or zoom changes the tilted-ring cache key, so every drag or wheel frame makes a new offscreen canvas and re-stamps 192 triangles.
3. **Per snapshot and per pointer move (React):** `buildScene` reruns on each `pulse:changed` and sorts up to 5,000 touches; `readouts` runs on every render; `setHover` with a new object on every pointer move re-renders the view and the tooltip re-filters every touch; `hitTest` scans every file; a `MutationObserver` on the whole document with `subtree` re-measures on any DOM change anywhere, including the terminal's.
4. **Main and IPC:** `store.add` filters all touches and walks all files per call, so a burst of N touches costs about N x 5,000; `snapshot` reduces once per agent. The hub pushes the full snapshot (up to 5,000 touches, structured-cloned) every 2 s while dirty, whether Astrometrics is shown or not. The file observer runs one `git check-ignore` process per changed file. opencode projects re-map the whole stored timeline every 10 s.
5. **What `scripts/perf.mjs` cannot see:** frame time is JS only (canvas raster, compositing and `shadowBlur` happen in the GPU process); CPU is sampled only for `type === 'Tab'`, so the GPU and main processes are never measured; `feedPulse` replaces `pulse:list` and pushes synthetic snapshots, bypassing the hub, `store.add`, the observer and the poll; the window is hidden and unthrottled at device scale 2; runs are 10 to 15 s, so long-session growth is not seen. A profile of the running app (Chromium tracing with the GPU process, plus main-process CPU) is needed to rank these.

## Brownfield Notes for EPIC-14 (read at `90031e2`)

1. **One boolean, many readers.** `detection.isAidlc` (`projectService.js:49-58`) is read in `ipc.js:766`, `menu.js:35`, `App.jsx:398-665` and `ProjectView.jsx:293-482`. The `offered` table is written twice (`App.jsx:401`, `ProjectView.jsx:360`) and must stay equal. `tests/main/menu.test.js`, `ipc.test.js`, `projectService.test.js` and `tests/renderer/AppShell.test.jsx`, `ProjectView.test.jsx`, `SetupAidlc.test.jsx` name `isAidlc`, so they will change.
2. **A Spec Kit project today is "not AI-DLC".** It shows the AI-DLC setup screen, and `watchForSetup` waits for `aidlc/spaces/` for ever. US-1401's fallback belongs in `detectProject`.
3. **Intent-keyed paths that break without a space.** `agents:progress` throws through `assertName(p.space)`; `agents:working` and `refreshQuestions` return nothing, quietly; `loadHandoffInputs` gives `[]`, so the handoff's stage boundary never fires. US-1410 asks for an explicit "cannot tell", not an empty state.
4. **Token readings have no source in Spec Kit.** They are written only from AI-DLC's usage ledger per in-flight intent; the history rebuild needs the ledger's transcript list and the audit's stage windows. US-1409 needs another source. The file name pattern `^[\w.-]+$` already fits Spec Kit feature folders.
5. **Settings are per machine.** `projectSettings` is keyed by the real root in `userData`, so US-1408's framework file is new. A new project key must be added in three places (`sanitizeProject`, `setProjectSettings`, `ipc.js:1298-1310`).
6. **Commands.** Only `commands.aidlc` exists and `harnessCommand` reads only that key. Spec Kit's invocation differs per integration, so the family must be per harness. Resume's intent-switch sequence is AI-DLC-only.
7. **Harness detection on opencode.** opencode counts as installed only by AI-DLC's files; in a Spec Kit project with only opencode, `harnessProblem` can stay silent.
8. **Editor.** `.claude/` is engine-owned and read-only in the editor; `.specify/memory/constitution.md` and `specs/` are editable.
9. **Keep.** The AI-DLC path must open exactly as today. Nothing may be written in `.specify/` or `specs/`. Every new text goes through `t()` in both locales, in the LCARS look, and through LCARS dialogs rather than `window.confirm`.

## Brownfield Notes for US-0031 (read at `6ec3546`)

1. **No page is chosen on open.** `AgentDialog` stays mounted, so `pageId`/`lastIndex` survive close and reopen; only a `focus` or Previous/Next changes them. `receiveAgentEvents` opens the dialog without naming the fresh event, and the "+n nya" snapshot survives, so a new page shows only as "+1 ny".
2. **Settled pages stay in the list.** `move` deletes only on `ended`; `list` returns every state. A question in `sent`/`handedBack`, a reply in `stale`, a handoff in `waiting` stay until the harness's answered event, a newer non-reply event, or the session's end.
3. **The handoff ranks last** (`agentOrder.js:6`), so the index fallback lands on older pages first.
4. **The dialog cannot close by itself while a settled page is left:** `hasNewQuestion` counts every non-early page.
5. **Keep:** BR2.1 (a live page being read stays put); audit pages have no store state and count as open; a `ended` page lingers 3 s for its status line on purpose; a newer handoff offer replaces the old one silently.

## Brownfield Notes for US-0608

1. **What is kept today.** Only the three release-list kinds are kept. An editor save, an agent's write in a terminal and a marker or criterion edit are held by nothing. The docs watcher sees them but only reloads the view.
2. **The intermittent assignment error: out-of-date hashes (most likely).** It happens on the in-place path only, with the checkout on `main` (or the docs branch): the renderer's hashes go stale because `features:changed` arrives several times per action, the view unlocks on any new `features`, `loadDocs` has no request id, `ReleasePicker` has no lock, and the cycle's `merge --ff-only` can change the checkout's files after a rebase.
3. **A conflict after a partial write.** `setStoryRelease` writes the epic, then the overview, then the plan rows; a refused overview or a throw from a plan-row write leaves the epic changed and the action removed.
4. **git contention in the person's checkout.** In-place commits share `.git/index` with the agent terminal, an editor's git and the person.
5. **Two app instances on one repo** have different `userData` but the same `dash/planning` branch; `worktree add` then fails and `serial` cannot see across processes.
6. **Why the waiting changes never show.** The status is read only on mount and on a `features` change and renders nothing at `pending === 0`; when idle a cycle pushes right after the action; a failed tick sends nothing; only the three kinds are counted; on a story branch the action lands elsewhere and the checkout never shows it.
7. **Target and protection.** `protectedMain` is learned once or from a refused push; the docs branch is `planningBranch` or `docs/planning`; the pull request is squash-merged at once and the branch kept.
8. **UI rules.** Every new text needs keys in both locale files under `features.planning.*`, in the LCARS look, and never colour alone.
9. **End-to-end tests are new.** Playwright `_electron.launch` needs a dev dependency, `electron-vite build`, `xvfb-run` on ubuntu, and a temp repo with a bare origin.

## Brownfield Notes for US-0030 / US-0210 / US-0303 (kept, not re-verified)

- US-0030: a permission wait sticks on the main row; the step count disappears when the hooks are current; the adapter drops everything that is not identifier-shaped; rows carry `sinceMs` but not `lastMs`.
- US-0210: a saved AI-DLC profile is efforts per group, not models; new intent detection needs a `startedWith`-style baseline; the question must be an LCARS dialog.
- US-0303: `runtime-graph.json` is git-ignored; the shards are per machine; missing is not empty; repeated stages sum their runs; a shallow clone has no tag dates.

## US-1412 focused scan addendum

- **Naming clarity: good.** Focused views and bridge calls are feature-oriented and identifiable.
- **Responsibility: good/fair.** Progress and feature data are separate; `SpeckitFeatures` owns loading, selection, filtering, metadata and detail composition.
- **Error handling: fair/good.** Feature load errors and file-level errors are surfaced; progress failures are logged and surfaced as an alert state.
- **Test presence: good for current behavior.** Four focused renderer test files cover component behavior and routing; they assert the current shell order and do not establish the target redesign.
- **Accessibility/style signals: good.** Labelled region/list, keyboard-focusable controls, translated text, read-only task checkboxes, existing LCARS primitives.
- **Visual validation: not performed.**
- Risks: the shell test requires progress before features, so a redesign must intentionally update it; the overview lacks an aggregate feature-completion model; keep task and artifact detail discoverable; compare layout in the actual app after design approval.

## US-1510 focused scan addendum

### Ratings for the Free flight filtering area

| Aspect | Rating | Evidence |
|---|---|---|
| Naming clarity | good | `listFreeSessions`, `classifyTurns`, `TURN_RULES`, `TURN_RULES` order documented in the header, `subOfWritten`, `costOf`, `promotedTo` |
| Single source of truth | good | classification lives only in `shared/turnKind.js`; the exclusion is one expression in one function |
| Function size | good | the scanned files are 78–480 lines with small functions; `FreeFlightView.jsx` (701) is the largest and is mostly JSX |
| Error handling | good | `readJournals` skips a broken line with a log line; `readingsOf` and `committedFiles` degrade to "no cost"/"no files"; `readTitles` and `readPromotions` read a missing file as empty |
| Purity | good | `turnKind.js`, `freeShare.js` and `journalSpans.js` import nothing and are tested without I/O |
| Coupling | fair | `freeflight:list` is a 20-line orchestration over six modules; `ipc.js` still holds the handler table inline |
| Test presence | good | 64 cases on `freeSessions` alone, including the exact exclusion boundary |
| Extensibility for US-1510 | poor | there is no seam for a second qualification criterion: the single `every` is the only gate, and no field in the summary describes session size |

### Where a qualification signal could go (gap analysis for US-1510)

1. **The one gate.** `listFreeSessions` (`freeSessions.js:429-432`) is the only place a session enters or leaves the list. A qualification test belongs there, beside the kind test, or in a small pure helper beside `subOfWritten` so it can be tested like `turnKind`.
2. **What the raw material supports without a format change.** Per session, the summary already holds the turn count, each turn's first line time (`atMs`), the written and changed paths, the commit count and the per-turn costs. So "a session with four or more turns", "a session that changed a file", "a session that ran longer than N minutes" and "a session that cost more than N" are all computable from today's data. A tool-count or tool-kind measure is not: `compactLine` and `RULE_FIELDS` drop `tool` and `toolId`, so it needs a new summary field and `INDEX_VERSION` raised from 3.
3. **What must not be persisted.** The journal is the privacy boundary (US-1501; `journalPrivacy.test.js`). A derived qualification flag may be recomputed; it should not be written into the journal or into `.thadeus/sessions.json`, and it must not require storing tool output or prompts.
4. **The second consumer.** `freeflight:share` builds its own turn set through `cachedTurns`/`freeShareByWeek` and never calls `listFreeSessions`. If the rule must also narrow the share, it has to live in the turn aggregation both use, not in `listFreeSessions`. If the share must stay whole (it is a measure of free *work*, not of the list), the rule belongs only in `listFreeSessions` and that asymmetry should be stated in the code.
5. **The renderer seam.** `filterSessions` is display-only and already has three controls. A qualification result exposed as a field (for example `qualified: true`) would let the view add a badge or a fourth filter without main-side changes; hiding sessions inside `listFreeSessions` would leave no way for the view to say what was hidden.

### Risks

- Hiding a session changes the total at `FreeFlightView.jsx` (`total` sums `visible`), which US-1507 FR8 defines as "over the listed sessions". A filter that hides sessions silently changes a number the story treats as authoritative.
- The exclusion rule is pinned by tests at `tests/main/freeSessions.test.js:111-139`; a new criterion added to the same expression will need those cases extended, and the e2e spec's list expectations may shift.
- AC1 (hide incidental activity) is already satisfied by the all-free rule. AC2–AC5 (a definition of incidental, a threshold, substantial investigation without file changes, and journals kept for Activity/cost/history) are open design work, not missing code.

## v0.4.9 focused scan addendum (read at `7bc7bd5`)

### Focused scan limits
- Read only; no test, build or app run. The ring-size cause and the 45/8 dropped sessions are taken from the story's analysis, not reproduced.

### Ratings (focused area)
| Area | Naming | Function size | Error handling | Tests | Duplication |
|---|---|---|---|---|---|
| Free flight data path | good | fair (`listFreeSessions` ~60 lines) | good (logged, never thrown) | good unit, no visual | fair |
| Free flight view | good | fair | good | good unit, no visual | poor (`FreeRow` copies `IntentRow`) |
| Astrometrics view | good | poor (`PulseView` effects, `scene.js` 2693 lines) | good | unit only, no e2e | fair |

### Technical debt for v0.4.9
- Whole-session membership and clone-wide shard rule drop real free work (US-0098).
- Rebuilt and opencode journals carry no paths, so they can never qualify.
- Look-alike row and detail instead of shared components (US-0099).
- Stage height measured from the foot bar with a 160 px floor (US-0100); border-only legend keys; static Tools list.
- No visual regression tests: screenshots are written for people, never compared.

### Risks
- Changing turn rules changes token bucketing (`lastTurnBucket`) and the weekly share; keep both on the same per-turn rule.
- An index version bump rereads every journal once on first start (NFR cost noted in US-0081).
- Pixel baselines on macOS vs Linux CI differ; baselines need a per-platform folder or a CI-only run.
