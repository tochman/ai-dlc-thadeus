## Developer Code Scan Results

### Scan Coverage

- **Analyzed deeply** (17 paths, `2895d6b`, focused on session filtering):
  - Session reading and the membership rule: `src/main/freeSessions.js`, `src/main/freeShareCache.js`
  - Journal writing and audit-turn reading: `src/main/journal.js`, `src/main/auditTurns.js`, `src/main/journalBackfill.js`
  - Pure classification and aggregation: `src/shared/turnKind.js`, `src/shared/freeShare.js`, `src/main/parsers/journalSpans.js`
  - View: `src/renderer/FreeFlightView.jsx`; and the `freeflight:*`, journal and backfill block of `src/main/ipc.js` (`:740-979`)
  - Tests: `tests/main/freeSessions.test.js`, `freeShare.test.js`, `freeShareCache.test.js`, `turnKind.test.js`, `journal.test.js`, `auditTurns.test.js`, `tests/renderer/FreeFlightView.test.jsx`, `tests/e2e/freeFlight.spec.js`
- **Skimmed only**: the path between the view and main (`preload/index.js` `freeFlight` members), and the modules this area calls at its edges (`promotions.js`, `parsers/spans.js`, `shared/agentText.js`, `platforms/`, `git.js` `commitsBetween`/`committedFiles`, `tokenReadings.js` readers). The whole prior store (US-1412 renderer, US-1509 Free flight, US-0428 Astrometrics, US-0807, EPIC-14, US-0608 and the earlier runs) was read as context and its prose retained.
- **Left out**: `node_modules/`, `out/`, `dist/`, `coverage/`, `.traces/`, `.claude/`, `.aidlc/`, `aidlc/`, lockfiles, and every source outside the filter area. The Activity, Cost and Velocity views were not re-read. No tests, builds, screenshots or application programs were run.

### Packages Found
- `src/main` — main process — JavaScript (ES modules) — journal writing, incremental reading, turn classification, git commit ranges, cost attribution, backfill, caches.
- `src/shared` — pure modules bundled into both processes — JavaScript — `turnKind.js` (classification) and `freeShare.js` (weekly sums), neither importing anything.
- `src/main/parsers` — pure parsers — JavaScript — `journalSpans.js` builds the timeline's per-tool spans from raw journal lines.
- `src/renderer` — renderer — JavaScript/JSX — `FreeFlightView.jsx`, a kept-mounted `.project-mode > .project-body` list/detail view.
- `tests/main`, `tests/renderer`, `tests/e2e` — tests — Vitest (node and jsdom) and Playwright `_electron`.

### Build System
- **Type**: existing Electron/Vite application with Vitest projects (`main` in node, `renderer` in jsdom, `scripts`), recorded in the shared CodeKB and not revalidated here.
- **Config Files**: not examined (`electron.vite.config.mjs`, `vitest.config.mjs`).
- **Build Dependencies**: `FreeFlightView` → `window.bridge.freeFlight` → `ipc.js` `freeFlightHandlers` → `freeSessions.js` (+ `journal.js`, `turnKind.js`, `git.js`, `fileWrite.js`), `promotions.js`, `journalBackfill.js`, `freeShareCache.js`, `shared/freeShare.js`, `parsers/journalSpans.js`. `FreeFlightView` also reads `agentActivity.{list,onChanged}` for live marks. No cycle.

### APIs Discovered
- Renderer bridge (`preload/index.js:234-241`): `freeFlight.list(projectId)`, `.rename(projectId, key, title)`, `.timeline(projectId, key)`, `.promote(projectId, key, framework)`, `.frameworks(projectId)`, `.share(projectId)`, `.onChanged(fn)`.
- Invoke channels (`ipc.js:885-929`): `freeflight:list`, `:rename`, `:timeline`, `:promote`, `:frameworks`, `:share`. Push: `freeflight:changed {projectId}` (a rebuilt session, or a resolved promotion).
- `freeflight:list` returns `{sessions, sources}`; each session is `{key, harness, sessionId, title, startMs, branch, turns, sub, files, changedFiles, turnList, firstPrompt, commits, cost, rebuilt, error, promotedTo}`.
- No channel, argument, payload field or setting expresses a filter, a threshold or a session-size notion. The full contracts are in `api-documentation.md` section 11.

### Frameworks & Libraries
- React 19 with `react-i18next`, the repository's LCARS primitives and `theme.css`; Node `fs.promises`/`path`/`node:crypto`; `Intl` for the share; `git` through `runFixed`. No new dependency is indicated by the scanned paths; versions were not rechecked.

### Test Coverage
- **Test Directories**: `tests/main/`, `tests/renderer/`, `tests/e2e/`.
- **Test Frameworks**: Vitest (node and jsdom) and Playwright; read, not run.
- **Coverage Config**: not rechecked (the store records v8 with an 80% line floor).
- The eight files read hold 173 cases: `freeSessions.test.js` 64 (including the exclusion boundary at `:111-139` and the commit-range cache at `:200-242`), `FreeFlightView.test.jsx` 40, `turnKind.test.js` 21, `journal.test.js` 19, `freeShareCache.test.js` 11, `freeShare.test.js` 10, `auditTurns.test.js` 5, `freeFlight.spec.js` 3.
- No case asserts a session's size, tool count, duration or investigation depth, and no case asserts that the list and the weekly share return the same session set.

### Code Quality Indicators
- **Linting**: not inspected in this focused scan (the store records ESLint and Prettier in CI).
- **CI/CD**: not inspected (recorded as gitleaks, coverage, lint, format, and the two platform builds; no end-to-end job).
- **Documentation**: every scanned file carries story and requirement ids in its header, and the non-obvious behaviour has a `ponytail:` note. The one membership rule is a single readable expression.

### Technical Debt Signals
- **There is exactly one filter, and it is about turn kinds.** `listFreeSessions` keeps a session only when `turns.length > 0 && turns.every((t) => t.kind === 'free')` (`freeSessions.js:429-432`). Nothing measures how substantial a session was.
- **Two consumers, one gated.** `freeflight:share` aggregates turns through `cachedTurns`/`freeShareByWeek` and never passes the gate, so the list and the share are not guaranteed to describe the same sessions. Nothing in the code says which is intended.
- **Two caches over one file set.** The session index (`<userData>/free-flight/<sha1(root)>.json`, `INDEX_VERSION = 3`) and `freeShareCache.js` both derive turns from the same journals. A parsing change must be made in both or the shares and the list disagree.
- **Per-tool data does not survive into the summary.** The journal keeps `tool`/`toolId` on disk, but `compactLine` and `RULE_FIELDS` drop them, so a tool-count measure needs new summary fields and an index version bump. `turnListOf` already yields per-turn time and cost.
- **The total is defined over what is listed.** `FreeFlightView` sums the visible sessions and excludes `sub === 'stories'`; hiding sessions silently changes a number the story treats as authoritative.
- **The renderer filter is display-only.** `filterSessions` narrows by live/finished, rebuilt/recorded and text; it cannot hide an incidental session, and it is not a place to add a qualification.
- **The journal is the privacy boundary.** It is the only record, it is append-only with a 5 MB cap and a 90-day prune, and Activity/cost/history read it directly rather than through this list.

## Handoff Summary
- **Intent-relevant finding**: US-1510's acceptance criterion 1 (hide incidental activity) is already satisfied by the single all-free rule at `src/main/freeSessions.js:429-432`, which keeps a session only when every one of its turns is `free`. What does not exist anywhere in the tree is a notion of *incidental* or *meaningful*: no threshold, no tool count, no duration or investigation measure, no payload field, and no test. A search for `incidental`, `meaningful` and `qualif` finds only the story text at `docs/features/epic-15-free-flight.md:170-183`. The qualification for AC2–AC4 is therefore new design work on top of one existing predicate, not a fix to a broken filter; AC5 (keep the journals for Activity, cost and history) holds today because those views read the journal and the token log directly.
- **Where the change would attach**: a session-level predicate belongs beside the all-free gate in `freeSessions.js`, testable like `turnKind.js`; it must not go into the per-turn classifier, and it must not go into `shared/freeShare.js`, which knows nothing of kinds. If the weekly share must follow the list, the predicate has to move into the turn aggregation both paths use — otherwise the two stay divergent. The raw material for a size measure already exists in the summary (turn count, per-turn `atMs`, paths, commits, per-turn costs); a tool-count or tool-kind measure needs a new `RULE_FIELDS` entry and `INDEX_VERSION` raised from 3.
- **Risks / follow-up**: the exclusion boundary is pinned by tests at `tests/main/freeSessions.test.js:111-139` and the list feeds the total at `FreeFlightView.jsx`, so a new criterion changes both a test contract and a number the story defines over the listed sessions. Consider returning the qualification on the session (for example `qualified`) rather than silently dropping sessions, so the view can say why one is absent. The staged store candidates are under `.aidlc-engine/codekb-stage-aidlc-dash/`; the scope fingerprint is minted over the 17 analyzed paths and `codekb-scope-diff --check` reports `VALID`.
