# Deployment Pipeline questions: US-0425

No questions are needed. Every question this stage asks is already answered by the team's affirmed Deployment practice in `team.md` and by the existing `.github/workflows/release.yml`:

- **Strategy:** desktop app, no hosted service. A release is the tag `vX.Y.Z` on `main` after a release PR bumps `package.json`.
- **Promotion gates:** story PR (`verify`), then a `release/v0.3.41` PR (`verify`, `build-mac`, `build-linux`), then the tag. There is no staging.
- **Production approval:** the hand check of the `.dmg`, green CI on the release PR, the merge, the tag.
- **Rollback:** fix forward; mark the release as a prerelease.
- **Feature flags:** none. The change is a renderer-only visual change with no flag.

## Assumptions & Open Questions

None.
