# Deployment log: v0.4.9 fixes (US-0098, US-0099, US-0100)

No deployment was executed. THADEUS is a desktop app shipped through GitHub Releases, so there is no server or staging environment.

- **What ships:**
  - US-0098: the free-session membership rule, per-turn evidence (changed files, git heads, writing shell commands), index v4 (`freeSessions.js`, `turnKind.js`, `journalBackfill.js`, opencode paths in `agentEvents.js` and `ipc.js`).
  - US-0099: Free flight rows as the intent row, the shared intent detail frame with Waterfall, Replay and Cost tabs, free-session tokens in the token arm and detail; the local `test:visual` suite.
  - US-0100: Astrometrics in one layout (tiles in the left arm, 60% scale floor), free sessions in the ring, whole-name labels, Busiest and legend fixed; the shared LCARS frame's BACK height, hairline and elbow leg in every view.
- **Story pull request:** #281 from `fix/v049-fixes`, squash-merged into `main` after the local checks passed (suite, coverage, ESLint, Prettier, `test:visual`). The PR runs only `verify`.
- **Before the PR:** `origin/main` was 21 commits ahead, all `.thadeus` syncs by the app. Merged into the branch with ours for those files; no code changed, so the suite was not rerun.
- **Diff check:** no file deleted against `main`; the largest removals are the U2 refactors of `FreeFlightView.jsx`, `IntentDetail.jsx` and `IntentList.jsx`.
- **Release:** v0.4.9, cut by a later release pull request and the `v0.4.9` tag.
- **Feature docs:** US-0098, US-0099 and US-0100 are ✅ Done for v0.4.9 in `docs/features/epic-00-fixes.md` (all criteria ticked, epic Status line updated) and in `docs/FEATURES.md`; `featureDocsStatus.test.js` passes.
