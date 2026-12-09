# Deployment log: US-0610

No deployment was executed. THADEUS is a desktop app shipped through GitHub Releases, so there is no server or staging environment.

- **What ships:**
  - The layered planning read model (`planningRecord.js`, `planningSync.js`, `features.js`).
  - Pushed entries kept with their PR, and `dropHeld` dropping release actions as a group.
  - Live re-reads, with the 5-minute fetch and `fetchedAt` (`ipc.js`).
  - The LCARS sync chips, legend and conflict link (`FeaturesView.jsx`, `theme.css`), with sv/en strings.
- **Story pull request:** #264, squash-merged into `main` after the local checks passed (suite, ESLint, Prettier, e2e, perf). The PR runs only `verify`.
- **Before the PR:** `origin/main` had no commits ahead of the branch, so no merge was needed.
- **Release:** v0.4.5, cut by a later release pull request and the `v0.4.5` tag. Before that, US-1505, US-1506 and US-0089 move to a new v0.4.6, as the person decided.
- **Feature docs:** US-0610 is ✅ Done for v0.4.5 in `docs/features/epic-06-feature-docs.md` (all 8 criteria ticked, epic Status line updated) and in `docs/FEATURES.md`.
