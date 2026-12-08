# Deployment strategy: US-1502 Turn kinds

Desktop app, released by tag. No staging, no blue/green or canary, no feature flag: nothing in the UI shows turn kinds yet, so the release changes nothing a user sees. The journal lines gain one field.

1. Squash-merge the story PR into `main` once `verify` is green.
2. US-1502 ships in v0.4.0, the Epic 15 minor release, with the other stories in `docs/releases/0.4.0.md`.
3. Gates, in order: the `.dmg` hand check, green CI on the release PR, the merge, the tag `v0.4.0`.
4. Smoke test after publishing: all three files present, an earlier install is offered the update, About shows 0.4.0, and a new session's journal start and end lines carry `shard` as a number.
