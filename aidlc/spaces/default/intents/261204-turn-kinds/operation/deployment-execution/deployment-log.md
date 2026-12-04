# Deployment log: US-1502

No deployment executed. THADEUS is a desktop app shipped through GitHub Releases; there is no server or staging environment.

- **What ships:** `classifyTurns` in `src/shared/turnKind.js` (each journal turn marked `aidlc`, `speckit` or `free`, with its reference and deciding rule), the shard byte size on the journal's turn start and end lines (`src/main/journal.js`), and the rule tooltip texts in Swedish and English.
- **Release:** v0.4.0, cut by a later release pull request and the `v0.4.0` tag (see `deployment-pipeline/deployment-strategy.md`).
- **Story pull request:** runs only `verify` (gitleaks, coverage tests, ESLint, Prettier, built-app end-to-end tests).
- **Feature docs:** US-1502 ✅ Done for v0.4.0 in `docs/features/epic-15-free-flight.md` and `docs/FEATURES.md`.
