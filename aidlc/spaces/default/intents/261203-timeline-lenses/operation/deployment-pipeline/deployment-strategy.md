# Deployment strategy: US-0307 Timeline lenses

Desktop app, released by tag. No staging, no blue/green or canary, no feature flag: the lens switch reaches everyone in the release, and the Timeline lens, the default, looks as it does today.

1. Squash-merge the story PR into `main` once `verify` is green.
2. US-0307 ships in v0.3.39 with the other stories in `docs/releases/0.3.39.md`.
3. Gates, in order: the `.dmg` hand check, green CI on the release PR, the merge, the tag `v0.3.39`.
4. Smoke test after publishing: all three files present, an earlier install is offered the update, About shows 0.3.39, and an intent's Timeline switches between Compact, Timeline and Full, keeping the chosen lens after a restart.
