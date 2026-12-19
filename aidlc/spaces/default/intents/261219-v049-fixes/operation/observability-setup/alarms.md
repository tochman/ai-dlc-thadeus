# Alarms: v0.4.9 fixes

No paging and no hosted alarm. The checks that stop a release:

- **CI `verify`** on every PR: suite with the 80% line-coverage floor, ESLint, Prettier, gitleaks, built-app e2e. A failure blocks the merge.
- **`npm run perf:check`** before the release PR, set below the budget breach by a margin: rerun on `main` when a figure is within 5% of its budget, and treat a branch-only breach as a blocker.
- **`npm run test:visual`** (macOS, local) before the release PR: fails when the Free flight or Astrometrics layout drifts, or the ring is cut off or shrinks.
- **After publishing:** an issue reported by the person becomes an EPIC-00 story (escalation: the person, as owner, through GitHub issues on `tochman/ai-dlc-thadeus`); a broken release is marked prerelease as in the rollback runbook.
