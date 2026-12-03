# Deployment log: US-0307

No deployment executed. THADEUS is a desktop app shipped through GitHub Releases; there is no server or staging environment.

- **What ships:** the Timeline lens switch (Compact, Timeline, Full) with gate, review and jump groups (`src/shared/eventGroups.js`, `Timeline.jsx`, `theme.css`), the saved `timelineLens` setting (`settings.js`), and Swedish and English texts.
- **Release:** v0.3.39, cut by a later release pull request and the `v0.3.39` tag (see `deployment-pipeline/deployment-strategy.md`).
- **Story pull request:** runs only `verify` (gitleaks, coverage tests, ESLint, Prettier, built-app end-to-end tests).
- **Feature docs:** US-0307 ✅ Done for v0.3.39 in `docs/features/epic-03-audit-timeline.md` and `docs/FEATURES.md`; Progress row in `docs/releases/0.3.39.md`.
