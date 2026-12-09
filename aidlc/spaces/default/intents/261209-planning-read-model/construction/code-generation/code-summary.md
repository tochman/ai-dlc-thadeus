# Code Summary: US-0610 planning views show every change at once

All 11 plan steps are done and ticked. Nothing is committed yet.

## Files changed

- `src/main/planningRecord.js`: adds the `pushed` state and `markPushed` (FR2.1).
- `src/main/planningSync.js`: a push marks entries as `pushed` and keeps the PR number and URL. `dropHeld` replaces `dropCommitted` (FR1.2, FR2.2). `recordText` and `recordList` replace the in-memory previews (FR1.5). Adds the 5-minute fetch helper (FR3.2, FR3.3).
- `src/main/features.js`: `loadPlanningFeatures` builds base, then record, then own blocks, and returns the `sync` map (FR1, FR4.1).
- `src/main/ipc.js`: watches refs and the record (debounced `features:changed`), runs the 5-minute fetch scheduler, and adds `fetchedAt` to `planningStatus` (FR3).
- `src/renderer/FeaturesView.jsx`, `src/renderer/theme.css`: `SyncChip` on release and story rows, a legend and the last-fetched time in `PlanningSync`, and a conflict chip that opens its `PlanningConflict` panel (FR4, FR5).
- `src/shared/locales/{en,sv}.json`: `features.sync.*` keys (NFR1).
- Tests: `tests/main/{planningRecord,planningSync,features,ipc}.test.js`, `tests/renderer/FeaturesView.test.jsx`.

## Key decisions and deviations from the plan

- The record layer replays entries in a scratch folder, not in a worktree. `recordText` and `recordList` take an extra `ref` parameter.
- Ref and record watching reuse the existing chokidar watcher (`watchOpenFiles`) instead of a new `fs.watch`.
- A record write that touches only `.thadeus` files does not reload the views.
- Pushed entries are left out of the waiting list and the pending count.
- A conflict chip reaches its panel through a window event.
- The earlier ceiling (an action that a later action reverses was never dropped) is closed by loop-back 2.

## Tests

Test first: each Red run failed before its Green (step 9 had 6 failures before Green). Targeted results, all green:

| Project | Files | Passed |
|---|---|---|
| main | planningRecord, features, ipc, i18nKeys | 208 |
| scripts | planningSync | 69 |
| renderer | FeaturesView, useFeatures | 67 |

The planningSync tests run in the `scripts` project, not in `main` as the test instructions say. ESLint is clean, and Prettier was run on the touched files.

## Perf (NFR4)

- The first `npm run perf:check` was over two budgets: viewSwitchP95Ms 123.7 (budget 88) and freeFlightMainHeapMb 12.25 (budget 12).
- The check's fixture is not a git repository, so the replay never runs on the measured path. The only new work there is one read of the record file.
- Two new runs were within those budgets, with no code or budget changed. The second run passed every budget: viewSwitchP95Ms 19.5, freeFlightMainHeapMb 11.63, startupMs 324 (budget 330).
- startupMs is 32% above the stored baseline (246), though within budget. Build and Test should watch it.

## Loop-back 1 (Step 12)

In Build and Test, `tests/main/theme.test.js` (US-0417) failed because `.lcars-chip--sync-pending` used the reserved amber. It now uses `var(--muted)` (grey #9aa3b8), which no other sync chip uses. The other chips are unchanged:

| State | Colour |
|---|---|
| committed | steel blue |
| pushed | light steel |
| onMain | green, `--go` |
| conflict | soft coral |

The theme test passed 46/46 and FeaturesView passed 58/58 after the change.

## Loop-back 2 (Step 13)

In Build and Test, two end-to-end planning tests failed (`planning.spec.js:143` and `:150`). `dropHeld` checked each open action on its own, so a waiting "remove from release" was dropped before it was pushed. `dropHeld` now applies the open release actions in record order on the base and drops them only as a group, when the tree is then unchanged. Content entries keep their per-file check. This also closes the earlier ceiling, where a reversed action was never dropped.

Two new unit tests failed first. After the fix, planningSync passed 71/71 and the planning e2e tests passed 2/2.

## Not run here

The full suite with coverage (80% floor) and the e2e tests. Build and Test runs both.
