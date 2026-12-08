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

## US-0428: Astrometrics profiling (current intent)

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

The shared shell stays the same for both frameworks: the terminal, dialogs and hooks, the editor, git, the Features view and project settings. At `90031e2` every AI-DLC assumption hung on one boolean, `detection.isAidlc`. Where it is read and what a switch must touch is in `architecture.md` ("Where AI-DLC is assumed today") and `code-quality-assessment.md` ("Brownfield Notes for EPIC-14").

## Previous Intents

- **US-0608** (every planning change kept until it is pushed, EPIC-06): landed. `features:planningChanged` and `features:resolvePlanning` are now in the bridge. The notes in `architecture.md` and `code-quality-assessment.md` are from `39a3dbf` and were not re-verified.
- **US-0030** (agent progress honesty, EPIC-00): the notes are kept in `architecture.md` ("Agent progress today") and `code-quality-assessment.md`.
- **US-0210** (model profile switch, built). It asks to switch to a stronger model profile when an intent on a critical plan starts, and switches back when it ends. Its building blocks and limits are kept in `architecture.md` and `code-quality-assessment.md`. The main limit: a saved AI-DLC profile holds only efforts per group, not models.
- **US-0214** (agent activity from hook events, delivered): `src/shared/agentActivity.js`, the activity kinds in `dialog.sh` and `agentAdapters.js`, `agentActivity:list` and `agent:activity`.
- **US-0303** (project velocity, built): `parsers/velocity.js`, `project:velocity`, `VelocityView.jsx` with an intent tab.
- **US-0212** (cost rule pack, done): `src/main/costRules.js`, `src/shared/costRules.js`, `CostRulesSection.jsx`. It writes a marked block in the memory files after a diff.
- **US-0414** (shared tooltip, delivered): `Tooltip.jsx` with `tooltipPlacement.js`. `tests/renderer/noNativeTitle.test.jsx` forbids native `title=`.
- **US-0507** (agent progress, delivered in #55): `AgentProgress.jsx`, `parsers/agentProgress.js`, `src/main/agentProgress.js`.
