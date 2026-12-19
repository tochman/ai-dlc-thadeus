# Business Overview

## Purpose

T.H.A.D.E.U.S. (package `thadeus`, repository `aidlc-dash`) is a desktop "bridge console" for projects run with AI-DLC. It shows a project's AI-DLC records and embeds terminal tabs for the agent harness (Claude Code or opencode) and a shell. The records it shows are intents, stages, the audit log, Units, cost and tokens, and the feature docs. It is built and sold by Auctum Solutions AB under the MIT licence, and ships as an unsigned macOS `.dmg` and a Linux `.deb` from GitHub releases.

## Key Functionality

| Area | What the person gets | Epic |
|---|---|---|
| Intents and pipeline | An intent list with filters, intent detail with phases and stages, an artifact reader, the Unit DAG | EPIC-01, US-0411 |
| Audit timeline | A virtualised, filtered timeline of audit events with live highlighting; project velocity (US-0303, `VelocityView.jsx`) | EPIC-03 |
| Cost and tokens | Cost per stage, agent and model from the usage ledger and the audit shards of every machine; live token meters; a token detail view with Agent progress (US-0507, US-0214); the THADEUS cost rule pack (US-0212) | EPIC-02, EPIC-05 |
| Branding and desktop | The LCARS look, menu, About, splash, settings, the in-app updater, one shared tooltip | EPIC-04 |
| Astrometrics (Pulse) | A live canvas instrument: which agent read, wrote or deleted which project file in the last 15 minutes, agents as spheres, files on a ring, lightning from agent to file (US-0418 to US-0427) | EPIC-04 |
| Workflow control | Resume, Refresh from GitHub, AI-DLC setup, a questions popup, agent dialogs, the AI-DLC update check | EPIC-05 |
| Feature docs | Epics and stories from `docs/FEATURES.md`, release markers, a Releases tab, and release planning that is committed and pushed by the app (US-0606, US-0607) | EPIC-06 |
| Languages | Swedish and English through `t()` with ICU | EPIC-07 |
| Harnesses | Claude Code and opencode tabs; setup for other harnesses | EPIC-08 |
| AI-DLC configuration | Reading and changing settings, guards, plans and models through the `aidlc` CLI | EPIC-09 |
| Editing | Monaco editor tabs with hash-checked saves | EPIC-10 |
| Open source and team | The public-readiness review, licences, the secret scan; the team view | EPIC-11, EPIC-12 |
| Free flight | A journal of every agent session (`.thadeus/journal/`), each turn classified as AI-DLC, Spec Kit or free, and a Free flight view listing the all-free sessions with files, commits, turns and cost; sessions run outside the app are rebuilt from transcripts (US-1501 to US-1509) | EPIC-15 |

## Business Rules That Shape the Code

- **The app reads AI-DLC; it does not change it.** It never writes engine-owned files (state, audit, `intents.json`, `.aidlc-*`, harness folders). Workflow actions are typed into the visible terminal, or run through the official `aidlc` CLI with fixed arguments. Model changes go only through `aidlc config models`, and AI-DLC regenerates the agent files itself.
- **Everything is confined to the root.** Every path the renderer names goes through `resolveInRoot`.
- **Broken input stays local.** A half-written file keeps the last good value and affects only its own intent.
- **Status is never colour alone, and every text is translated.**
- **Keyboard parity.** Whatever a pointer can reveal, focus must reveal too.
- **The LCARS look everywhere**, new views and dialogs included (project rule, 2026-11-16).
- **No agent text in an activity row** (US-0214 NFR2), except the deliberate US-0030 fields.
- **Release planning never disturbs the work** (US-0606): on a branch other than the target, the app commits in a temporary worktree on its own branch `dash/planning`, never in the checkout.
- **Astrometrics keeps no file content** (US-0418 FR5): only project-relative paths, one `outside` mark for anything outside the project, in memory for 15 minutes and at most 5,000 touches.
- **The journal keeps no prompt, tool input or message text** (US-1501 FR1.1, US-1510 AC5). It keeps identifiers, tool names, project-relative written paths, git state at turn edges and the audit shard's byte size.

## US-1509: Free flight overhaul (previous intent, released in v0.4.5)

The person called the Free flight UI "a damn joke" (2026-12-06). US-1509 rebuilt the list and the detail so that they cannot be told apart from the intents list and detail. It covered:
- the LCARS framing, the arm and sub-blocks, the rows, colours, type, spacing and states;
- a list that scrolls inside its view and never covers the terminal;
- rows that tell sessions apart;
- a detail that shows files, commits, turns and cost.

It ran on the `express` plan. Rendered pictures were approved before the build, and visual changes went behind a switch that is now gone (US-1509 FR2.3). The focused scan (`6ea7890`) read the view, the intents list and detail it must match, the LCARS primitives, the layout CSS and the main-side session reader. The gap table is in `component-inventory.md` ("Free flight vs the intents list") and is now history: the current view has the drawer, filters, sort, tiles and detail frame the table asked for. The data path is in `architecture.md` ("Free flight list and detail").

Business rules that still hold:
- A session is listed only when every turn is free (US-1507 FR8), and one AI-DLC or Spec Kit turn removes the whole session (US-1510 AC1, already implemented by that rule).
- Its cost is its `free-<harness>-<sessionId>` bucket, plus `stories-<...>` when the session wrote an epic file; a stories session's cost counts apart from the free total.
- The view's total sums the listed non-stories sessions.
- Titles live in `.thadeus/sessions.json`.
- The journal keeps no prompt, input or message text (US-1501).

## US-1510: Keep incidental activity out of Free flight (current intent, 2026-12-14)

The person's clarification of 2026-12-14: Free flight should show useful work done outside AI-DLC and Spec Kit, not every agent session. The story asks for:
- any session containing an AI-DLC intent or Spec Kit feature turn to be excluded entirely;
- meaningful work tied to a project feature, user story, task or code concern to appear, including substantial investigation that changes no project file;
- incidental or trivial activity to be hidden;
- the journal to keep recording for Activity, cost and history, so hiding is a Free flight choice only;
- the criteria to be explicit, testable, and to need no prompt text or tool input in the journal.

What the code does today (this scan): `listFreeSessions` keeps only all-free sessions (`freeSessions.js:431`), which already satisfies AC1 through US-1502/US-1508's turn rules. There is no qualification signal or threshold of any kind — no incidental/meaningful notion, no per-turn tool or file count, no investigation measure — in `freeSessions.js`, `turnKind.js`, `journal.js` or the view. AC2–AC5 are therefore open, and the qualification signal is the design work of the requirements stage. The scanned code can already supply inputs: written paths and turn count (`changedFiles`, `turns`), per-turn first-line times (`turnList`), tool identifiers (`tool`, kept in the journal but dropped by `compactLine`/`RULE_FIELDS`), and the audit/shard signals the rules read.

## US-0428: Astrometrics profiling (previous intent)

The person reports that Astrometrics slows the app, and earlier passes (US-0083, US-0427 and the sixth pass) cut drawing work without finding the real cause. This intent profiles the running app to find it. The focused scan (`eaa7f031`) read the view, its scene code, the main-process Pulse hub, the opencode activity mapper and the perf runner. The likely costs and the blind spots of `scripts/perf.mjs` are in `code-quality-assessment.md` ("Astrometrics Performance Notes"); the data path is in `architecture.md` ("Astrometrics data path and frame loop").

## US-0807: Cross-harness resume and handoff (previous intent)

The app's existing resume surface includes parked-intent state and a stage-aware label. The renderer routes resume through the currently active agent terminal and its harness command; main exposes park/unpark IPC operations. The scanned UI does not itself establish or display which harness parked or resumed an intent. See `architecture.md` and `api-documentation.md` for the bounded code path. This finding is based on the focused US-0807 scan, not a full re-verification of the product.

## Active Intent at `90031e2` (EPIC-14, US-1401–US-1410)

The intent was `spec-kit-framework` (classic, for v0.3.0). It lets a project follow GitHub Spec Kit instead of AI-DLC, never both. Spec Kit is the `specify` CLI plus `/speckit-*` slash commands, with its files in `.specify/` and `specs/<feature>/`. The person wanted:
- one value, `framework: 'aidlc' | 'speckit'`, that decides the left arm's view set (US-1401);
- a Spec Kit feature list with each feature's flow and tasks (US-1402);
- the next `/speckit-*` command offered and typed into the agent terminal (US-1403);
- a constitution and extensions view (US-1404);
- Spec Kit setup through `specify init`, after a preview (US-1405);
- detection and a framework choice on first open (US-1406), switching later (US-1407), and the choice kept in the repository (US-1408);
- a token log per feature (US-1409), and waiting questions and agent progress in a Spec Kit project (US-1410).

The shared shell stays the same for both frameworks: the terminal, dialogs and hooks, the editor, git, the Features view and project settings. At `90031e2` every AI-DLC assumption hung on one boolean, `detection.isAidlc`. Where it is read and what a switch must touch is in `architecture.md` ("Where AI-DLC is assumed today") and `code-quality-assessment.md` ("Brownfield Notes for EPIC-14"). US-1410's Spec Kit question and progress path now exists (`SpeckitProgress`), and `activeFeature(p.root)` is read by `turnContext`, so a Spec Kit turn can be classified without a project space.

## US-1412: Spec Kit overview alignment (focused scan, 2026-12-13)

The Spec Kit overview presented `SpeckitProgress` first, then `SpeckitFeatures` inside a shared LCARS `Frame`. The feature component owns the selectable feature list and selected feature's flow, task phases and read-only files; it also exposes command and archive actions. This scan compared that structure with the AI-DLC intent list/detail and FreeFlight's newer LCARS layout. The existing screen already offered substantial feature and task detail, but progress was visually above (and therefore preceded) the feature content. US-1412's design should make feature progress the primary overview signal while keeping tasks and artifacts reachable on demand; the source scan alone does not prescribe a specific interaction or layout change.

Evidence and current component relationships are recorded under `architecture.md` and `component-inventory.md`. Renderer tests assert the then-current shell ordering, feature selection/detail, task checkboxes, file reading and project routing; no tests or application were run in that scan. The store still describes the Spec Kit shell as it was read; this run did not re-read it.

## US-1412: Spec Kit overview alignment (focused scan, 2026-12-13)

The current Spec Kit overview presents `SpeckitProgress` first, then `SpeckitFeatures` inside a shared LCARS `Frame`. The feature component owns the selectable feature list and selected feature's flow, task phases and read-only files; it also exposes command and archive actions. This scan compared that structure with the AI-DLC intent list/detail and FreeFlight's newer LCARS layout. The existing screen already offers substantial feature and task detail, but progress is visually above (and therefore precedes) the feature content. US-1412's design should make feature progress the primary overview signal while keeping tasks and artifacts reachable on demand; the source scan alone does not prescribe a specific interaction or layout change.

Evidence and current component relationships are recorded under `architecture.md` and `component-inventory.md`. Renderer tests assert current shell ordering, feature selection/detail, task checkboxes, file reading and project routing; no tests or application were run in this scan.

## Previous Intents

- **US-1506, US-1505, US-0089, US-0093, US-0430** (free share, timeline, stories, committed files, commit caching): landed in the same area. This scan reads their current code (`freeShare.js`, `freeShareCache.js`, `journalSpans.js`, `promotions.js`, the commit cache in `freeSessions.js`) and records it under "Free flight" sections.
- **US-0608** (every planning change kept until it is pushed, EPIC-06): landed. `features:planningChanged` and `features:resolvePlanning` are now in the bridge. The notes in `architecture.md` and `code-quality-assessment.md` are from `39a3dbf` and were not re-verified.
- **US-0030** (agent progress honesty, EPIC-00): the notes are kept in `architecture.md` ("Agent progress today") and `code-quality-assessment.md`.
- **US-0210** (model profile switch, built). It asks to switch to a stronger model profile when an intent on a critical plan starts, and switches back when it ends. Its building blocks and limits are kept in `architecture.md` and `code-quality-assessment.md`. The main limit: a saved AI-DLC profile holds only efforts per group, not models.
- **US-0214** (agent activity from hook events, delivered): `src/shared/agentActivity.js`, the activity kinds in `dialog.sh` and `agentAdapters.js`, `agentActivity:list` and `agent:activity`.
- **US-0303** (project velocity, built): `parsers/velocity.js`, `project:velocity`, `VelocityView.jsx` with an intent tab.
- **US-0212** (cost rule pack, done): `src/main/costRules.js`, `src/shared/costRules.js`, `CostRulesSection.jsx`. It writes a marked block in the memory files after a diff.
- **US-0414** (shared tooltip, delivered): `Tooltip.jsx` with `tooltipPlacement.js`. `tests/renderer/noNativeTitle.test.jsx` forbids native `title=`.
- **US-0507** (agent progress, delivered in #55): `AgentProgress.jsx`, `parsers/agentProgress.js`, `src/main/agentProgress.js`.

## US-1412: Spec Kit overview

The current Spec Kit screen leads with an agent-progress strip, followed by a feature navigator and the selected feature's workflow, task phases and artifact links. Its feature detail is useful but occupies the main overview continuously. Compared with AI-DLC's intent list/detail and FreeFlight's matching list/detail layout, Spec Kit has no cross-feature completion summary in the overview. Source evidence supports elevating feature progress and deferring selected-feature detail; it does not prescribe a specific design.

## v0.4.9 fixes: US-0098, US-0099, US-0100 (focused scan, 2026-12-19, `7bc7bd5`)

Reported after v0.4.8. Free flight is meant to hold every session part that did project work (changed a project file or made a commit) outside an AI-DLC intent or a Spec Kit feature; questions and reads do not count. Today far fewer sessions show (5 of about 50 here), because membership is decided per whole session and several rules mark free turns as framework turns (see architecture.md, "v0.4.9 focused scan addendum").

- **US-0098**: the membership rule becomes per session part; free turns next to framework turns, rebuilt sessions and opencode sessions must qualify on their own file writes and commits, and a session's commits must be its own.
- **US-0099**: the Free flight list row and session detail must be the intent row and intent detail (same parts, same tabs: Waterfall, Replay, Cost as their own tabs; token arm and token detail), plus turns, files and commits tabs.
- **US-0100**: Astrometrics must fill its view, show free sessions under "All project activity", and show readable labels (Busiest without id fragment, a filled legend).
- All three add Playwright visual baselines that fail on a layout change; none exist today.
