## Developer Code Scan Results

Focused scan for v0.4.9 (US-0098, US-0099, US-0100) at `7bc7bd56`. Read only: no tests, builds or programs were run.

### Scan Coverage
- **Analyzed deeply**:
  - src/main/freeSessions.js
  - src/main/journalBackfill.js
  - src/main/journal.js
  - src/main/agentAdapters.js (activity and tool-start part, `:290-395`; the dialog and permission part by signature)
  - src/shared/turnKind.js
  - src/shared/freeQualification.js
  - src/renderer/FreeFlightView.jsx
  - src/renderer/IntentDetail.jsx
  - src/renderer/IntentList.jsx
  - src/renderer/PulseView.jsx
  - src/renderer/pulse/scene.js (scene build, fitRing, readouts, theme, file labels, sphere names; the draw code by outline)
  - tests/e2e/freeFlight.spec.js
  - tests/e2e/intentLayout.spec.js
  - tests/e2e/bridgeLook.spec.js
- **Skimmed only**:
  - src/renderer/pulse/vendor/ (file list only)
  - tests/e2e/ (the other specs, by grep for screenshots and pulse)
  - src/main/pulse.js (agentName, agentOf, pulsePaths, relativePath only; outside the brief's paths, read at the boundary)
  - src/renderer/theme.css (`.pulse-key`, `.pulse-harness` rules only)
  - playwright.config.mjs
- **Left out**: node_modules/, out/, dist/, tests/.tmp/, AI-DLC's own install (.claude/, aidlc/)

### Packages Found
- aidlc-dash (THADEUS) — Electron desktop app — JavaScript (ESM), React 19 renderer — unchanged since the store; see technology-stack.md.

### Build System
- **Type**: npm + electron-vite (unchanged)
- **Config Files**: package.json, playwright.config.mjs (testDir `tests/e2e`, workers 1, no `expect.toHaveScreenshot` settings, no snapshot dir)
- **Build Dependencies**: e2e runs against `out/main/index.js` (built first).

### APIs Discovered
- IPC — `freeflight:list|timeline|rename|promote|share|frameworks` (unchanged shape), `pulse:list`, `pulse:changed`.
- Internal — `listFreeSessions`, `readJournals`, `lastTurnBucket`, `classifyTurns`, `qualifiesFreeSession`, `linesOfTranscript`, `linesOfOpencodeSession`, `pulsePaths`, `fitRing`, `readouts`, `buildScene`.

### Frameworks & Libraries
- @playwright/test ^1.65.1 — e2e through `_electron`; electron ^45.3.1; React 19, react-i18next (unchanged).

### Test Coverage
- **Test Directories**: tests/main, tests/renderer, tests/e2e
- **Test Frameworks**: vitest (unit), Playwright (e2e)
- **Coverage Config**: present (vitest, 80% lines)
- **Visual tests**: none compare. `freeFlight.spec.js` and `bridgeLook.spec.js` write PNGs to `tests/.tmp/...` with `page.screenshot`, only when `THADEUS_PERF_HIDDEN=1`. No `toHaveScreenshot`, no committed baselines, no Astrometrics (pulse) e2e at all.

### Code Quality Indicators
- **Linting**: ESLint 9 + Prettier 3 (unchanged)
- **CI/CD**: `.github/workflows/release.yml` verify job runs e2e (unchanged)
- **Documentation**: every function carries a story/requirement doc comment; `ponytail:` ceilings marked.

### Technical Debt Signals
- `FreeRow` (FreeFlightView.jsx:206) copies `IntentRow`'s markup; `IntentRow` (IntentList.jsx:189) is not exported, so the two drift.
- `FreePanel` has four tabs and stacks Waterfall + AgentTree + Replay in one Timeline tab; IntentDetail has nine tabs with Waterfall, Replay, Cost on their own and a token `arm` (TokenView / TokenDetail); FreePanel passes no `arm`.
- Session summary keeps `changed` and `firstHead/lastHead` per session, not per turn, so a per-turn membership rule has nothing to read yet.
- `.pulse-key` is a border-only 8 px box (theme.css:2271): the READ/WRITE/DELETE legend looks empty.
- The Tools HUD lists every harness in `HARNESSES` statically, not the ones active.

## Handoff Summary
- **Intent-relevant finding**:
  - US-0098: membership is all-or-nothing per session: `allTurnsFree` (freeSessions.js:477) plus `hasFrameworkTurn` (freeQualification.js:24). `byShard` (turnKind.js:70) marks a turn AI-DLC whenever the clone's shared audit shard grew, whatever session wrote it. `bySession` (turnKind.js:84, seeded at :107) gives every undecided turn the nearest earlier command, else the session's *first* command, so turns before `/aidlc` and free turns after it become AI-DLC. Rebuilt sessions carry no `path` or `git` (`linesOfTranscript` emits only tool name/id, journalBackfill.js:133; opencode likewise :394), so `qualifiesFreeSession` never passes them. opencode hook tool starts call `pulsePaths(..., d.cwd ?? null, d.cwd ?? null)` (agentAdapters.js:356); with no cwd an absolute `filePath` resolves as `outside`, so no `path` is written. Commits are `commitsBetween(firstHead, lastHead)` over the whole session (freeSessions.js:497), which takes in pulls and other sessions' commits.
  - US-0099: rows and detail are look-alikes, not the same parts (see debt signals). Costs live in `free-<key>`/`stories-<key>` token buckets, while TokenView/TokenDetail read `cost.perIntent[dirName]`, so the token arm needs an adapter or a key shape.
  - US-0100: `fitRing` (scene.js:436) fills `min(w,h)` of the stage; the stage height is set by `fit()` (PulseView.jsx:219) from the terminal foot bar's top and floors at `STAGE_MIN` 160, and the short-layout switch depends on the arm height; a small ring in full screen points at this measurement (not reproduced here). Busiest text is `name(a) · harness [TAG]` (PulseView.jsx:450) with `name` from `agentName` = `<type> · <4-char id>` (pulse.js:151), so the id fragment and tool code are by construction. Free sessions only reach the ring as live hook touches; rebuilt sessions never feed the pulse.
- **Risks / follow-up**: per-turn data needs an index version bump (`INDEX_VERSION` 3, freeSessions.js:38) or saved indexes keep old summaries. Changing `bySession` changes US-1508's tested behaviour; its tests must be rewritten, not deleted. The ring-size cause should be confirmed with a Playwright screenshot before the fix. Visual baselines need `toHaveScreenshot` with a committed snapshot dir and fixed device scale, hidden window and frozen animation (bridgeLook.spec.js already freezes them).
