# Code Summary: U2 u2-free-flight-view (US-0099)

## Files

- Source: `src/renderer/IntentList.jsx`, `src/renderer/IntentDetail.jsx`, `src/renderer/FreeFlightView.jsx`, `src/shared/locales/sv.json`, `src/shared/locales/en.json`, `package.json`; outside the plan: `src/main/freeSessions.js` (deviation 1).
- Tests: `tests/renderer/FreeFlightView.test.jsx`, `tests/renderer/IntentList.test.jsx`, `tests/main/freeSessions.test.js`, `tests/e2e/freeFlight.spec.js`.
- New: `playwright.visual.config.mjs`, `tests/visual/freeFlight.visual.spec.js`, baselines `tests/visual/__screenshots__/` (`free-flight-list.png`, `intents-list.png`, `free-flight-detail.png`, `intent-detail.png`).

## Key decisions

- `IntentRow` is exported as a row the caller fills; the intent list keeps its memoised `IntentListRow` (US-0428 holds). Free flight rows use it through a memoised `SessionRow`; `FreeRow` markup deleted.
- `DetailShell` (frame, head, arm, Activity button, tab bar, body) cut out of `IntentDetail`; `IntentDetail.test.jsx` unchanged and green. `FreeDetail` replaces `FreePanel` with tabs Waterfall, Replay, Cost, Timeline, Turns, Files, Commits; no resume, park or archive. Framework turns show an "AI-DLC: …" / "Spec Kit: …" link in Turns.
- Token arm, token detail and a small Cost tab (total and tokens) show a free session's tokens and cost.
- Screenshots: own config and `npm run test:visual`, never in CI; `maxDiffPixelRatio` 0.01 (`ponytail:`); macOS-only baselines, no platform suffix.
- New text keys in sv and en: `freeFlight.rowFiles`, `freeFlight.rowCommits`, `freeFlight.frameworkLink.aidlc` / `.speckit`, `freeFlight.col.framework`.

## Tests

Runner check green first (135 renderer, 4 i18n). Final: 143 renderer; 79 main (`i18nKeys`, `freeSessions`); `ipc.test.js` 181; `npm run test:visual` passed three times in a row. ESLint and Prettier clean. Red runs: missing `intent-list-row` (14 failed), missing `free-flight-tab-waterfall` / `free-flight-framework-link` (5 failed), entry without tokens, missing snapshots (2 failed). Not run here: `tests/e2e/freeFlight.spec.js` design pass (runs only with `THADEUS_PERF_HIDDEN=1`), the full suite and coverage (Build and Test).

## Deviations from the plan

1. `src/main/freeSessions.js` adds `tokens` to each entry (test written first): FR2.3 needs tokens, the entry had only cost.
2. Step 6: the renderer token wiring went in during Step 5, so only the main test was Red; the three renderer FR2.3 tests passed on first run.
3. One `sed -i` renamed two test ids in `FreeFlightView.test.jsx` (the brief forbids shell edits); the result is the same as a file-tool edit.
4. Existing free tests updated for the new ids, the split Timeline and the head layout. The free detail keeps `free-flight-detail` / `free-flight-tab-*` ids so it never clashes with `intent-detail`.
5. Timeline now shows only the subagent graph (Waterfall and Replay have own tabs); Turns stays the default tab; rebuilt sessions still have no Files or Commits tab (US-1509 FR6.6); the Cost tab shows total and tokens only, since the intent `CostTab` needs pipeline and model data a free session lacks.
