# Deployment Strategy: US-0309 Intent Spans (finish)

Desktop app; there are no environments and no staging.

1. Squash-merge PR #193 into `main` once `verify` is green (or the local checks pass, per the team's finish standard).
2. US-0309 waits on `main` for the v0.3.37 release PR, which bumps `package.json` and runs the builds.
3. Hand check of the `.dmg`, then the tag `v0.3.37` publishes the release.

No feature flag: the spans are read-only derived data that the views already consume.
