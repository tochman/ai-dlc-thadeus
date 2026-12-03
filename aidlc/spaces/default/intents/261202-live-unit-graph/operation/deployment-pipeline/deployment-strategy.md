# Deployment strategy: US-0306 Live unit graph

Desktop app, released by tag. No staging, no blue/green or canary, no feature flag: the live graph replaces the static Units tab for everyone in the release.

1. Squash-merge the story PR into `main` once `verify` is green.
2. US-0306 ships in v0.3.39 with the other stories in `docs/releases/0.3.39.md`.
3. Gates, in order: the `.dmg` hand check, green CI on the release PR, the merge, the tag `v0.3.39`.
4. Smoke test after publishing: all three files present, an earlier install is offered the update, About shows 0.3.39, and the Units tab of a live intent shows a running node with its stage and agent.
