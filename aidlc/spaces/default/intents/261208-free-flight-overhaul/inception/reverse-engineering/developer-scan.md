# Developer Code Scan: US-1509 Free flight overhaul

Focused scan at `6ea7890` for US-1509 ("A deep overhaul of the Free flight view, in line with the app's design"). The developer did the scan and the synthesis. No tests, builds or programs were run.

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `src/renderer/FreeFlightView.jsx` (225 lines, whole file)
  - `src/renderer/IntentList.jsx` (394 lines, whole file)
  - `src/renderer/IntentDetail.jsx` (render tree, `headReadouts`, `RenameControl`)
  - `src/renderer/Lcars.jsx` (`Pill`, `SegBar`, `Block`, `SectionHeading`, `ListDrawer`, `stagger`, `useEntrance`, `DiagonalFrame`, `Frame`)
  - `src/renderer/ProjectView.jsx` (the intents branch `AidlcProject`, the view switch, where Free flight mounts, the terminal)
  - `src/renderer/App.jsx` (the arm: `ArmBlock`, `ArmSubtabs`, the Free flight block)
  - `src/renderer/theme.css` (palette, layout grid, drawer, intent rows, Free flight, terminal and foot bar rules only)
  - `src/main/freeSessions.js` (whole file)
  - `src/main/journalBackfill.js` (lines 1-153 and its export list)
  - `src/shared/turnKind.js` (whole file)
  - `src/main/ipc.js` (only the `freeflight:*` handlers, `startBackfill` and the free-turn token bucket, `:625-705`, `:756-778`)
- **Skimmed only**: `src/preload/index.js` (the `freeFlight` group), `src/renderer/TerminalPanel.jsx` (by its CSS only), `src/renderer/StoryComments.jsx` (link pattern, by grep), `src/main/index.js` (link handler, by grep), `docs/features/epic-15-free-flight.md` (US-1509), `tests/` (Free flight test names only), `src/shared/locales/en.json` (`freeFlight.*` keys)
- **Left out**: `node_modules/`, `out/`, `dist/`, `build/` output, lock files, `coverage/`, AI-DLC's own install (`.claude/`, `.kiro/`, `.codex/`, `.cursor/`, `.opencode/`, `.aidlc/`, `aidlc/`)

### Packages Found
- `thadeus` - Electron desktop app - JavaScript/JSX - one package (see the codekb `technology-stack.md`)

### Build System
- **Type**: npm with electron-vite (unchanged; not re-read)
- **Config Files**: `package.json`, `electron.vite.config.mjs`, `vitest.config.mjs`
- **Build Dependencies**: none new for this area

### APIs Discovered
- IPC: `freeflight:list(projectId)` returns `{sessions, sources}`; `freeflight:rename(projectId, key, title)`; push `freeflight:changed {projectId}`. Bridge: `window.bridge.freeFlight.{list, rename, onChanged}`. The view also reloads on `agentActivity.onChanged`, at most once a second.

### Frameworks & Libraries
- React 19, react-i18next (`t()` with ICU), the app's own LCARS primitives (`Lcars.jsx`) and `Tooltip.jsx`. No new library.

### Test Coverage
- **Test Directories**: `tests/renderer/FreeFlightView.test.jsx` (19 cases), `tests/main/freeSessions.test.js`, `turnKind.test.js`, `journalBackfill.test.js`, `tests/e2e/freeFlight.spec.js`
- **Test Frameworks**: vitest (jsdom for the renderer), Playwright `_electron` for e2e
- **Coverage Config**: present (80% line floor, `vitest.config.mjs`)

### Code Quality Indicators
- **Linting**: ESLint 9 and Prettier, in CI
- **CI/CD**: `.github/workflows/release.yml` (not re-read)
- **Documentation**: module header comments name the stories (US-1503, US-1504, US-1507, US-0081)

### Technical Debt Signals
- `FreeFlightView.jsx` reuses the intents classes (`intent-row`, `intent-slug`, `intent-cost`), but borrows unrelated ones for the detail: `setup-actions`, `refresh-list`, `refresh-error`, `btn`, `btn-link`, a bare `<input>`.
- `freeflight:list` calls `listMergedPulls` (the platform) and one `git` (`commitsBetween`) per session on every reload. The view reloads up to once a second while a session writes (`ipc.js:757-776`, `freeSessions.js:305`).
- Rebuilt sessions have no `path` and no `git` lines (`journalBackfill.js:65-150`), so no files, branch or commits.
- `files` holds every touched path, reads included (`freeSessions.js:122`). The row's "first file" may be a file that was only read.
- `ponytail:` notes at `FreeFlightView.jsx:158`, `freeSessions.js:20`, `:167`, `:259`.

## Handoff Summary
- **Intent-relevant finding**: Free flight already uses `ListDrawer` and the intent-row classes (US-1507), but it is not built like the intents view:
  - **Mounting.** It sits outside `.project-mode` and `.project-body`, directly in `.project-main` as `section.free-flight-view` (`ProjectView.jsx:562`, `theme.css:1616`).
  - **Detail.** It has no `DiagonalFrame`, no readouts, no tiles, no `useEntrance`, and no empty `Frame` (compare `IntentDetail.jsx:351-534`, `ProjectView.jsx:233-236`).
  - **Rows.** Not memoised. There is no row-tab state, no filters and no sort.
  - **Turns.** The turn list is one identical "Free" chip per turn, because the list holds only all-free sessions (`freeSessions.js:304`).
  - **Arm.** The arm block has no count figure and no live strip (`App.jsx:702-705` vs `:658-666`).
  - The full gap table is in the codekb `component-inventory.md` ("Free flight vs the intents list").
- **Risks / follow-up**:
  - Keep the cost rule: a session's cost comes only from its `free-<key>` bucket. The view's total sums only the listed sessions (US-1507 FR8).
  - Keep `data-testid`s that the tests and e2e read (`free-flight-*`).
  - The reload cost (pulls and git per session, every second) needs a decision before more data is added per row.
  - Telling two sessions in the same minute apart (AC4) needs data the list has now (title, `files[0]`, turn count). A changed-file-only list needs a read/write mark in the journal summary, which it does not keep.
  - It was not verified by rendering whether the list overlaps the terminal today. The CSS bounds it (`flex:1; min-height:0; overflow:auto`).
