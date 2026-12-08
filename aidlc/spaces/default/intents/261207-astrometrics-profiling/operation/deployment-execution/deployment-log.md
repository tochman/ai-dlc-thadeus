# Deployment log: US-0428

No deployment executed. THADEUS is a desktop app shipped through GitHub Releases; there is no server or staging environment.

- **What ships:** the dev-only trace switch (`THADEUS_TRACE=1`), Astrometrics drawing and GPU fixes (`pulse/scene.js`), memoised lists (`memoByValue.js`, `IntentList.jsx`), the 10 s idle stop, main-process fixes (audit cache, cost refresh limit, own-write skip, one `git check-ignore`), and the `astrometrics-quiet` perf scenario.
- **Story pull request:** #256, squash-merged into `main` after local checks passed (suite, ESLint, Prettier). It runs only `verify` (gitleaks, coverage tests, ESLint, Prettier, built-app end-to-end tests).
- **Before the PR:** `origin/main` merged into the branch (docs and `.thadeus` only); one conflict in US-0429's background, both versions combined; feature docs test and Prettier green.
- **Release:** v0.4.4, cut by a later release pull request and the `v0.4.4` tag (see `deployment-pipeline/deployment-strategy.md`).
- **Feature docs:** US-0428 ✅ Done for v0.4.4 in `docs/features/epic-04-branding-and-desktop.md` and `docs/FEATURES.md`; met criteria ticked, two left open with the reason in the story's Outcome line.
