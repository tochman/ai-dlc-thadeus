# Deployment strategy: US-0428 Astrometrics profiling

Desktop app, released by tag. No staging, no blue/green or canary, no feature flag: the change is faster drawing and lower CPU, with the same look.

1. Squash-merge the story PR into `main` once `verify` is green.
2. US-0428 ships in v0.4.4 with US-0429, as `docs/FEATURES.md` plans.
3. Gates, in order: the `.dmg` hand check, green CI on the release PR, the merge, the tag `v0.4.4`.
4. Smoke test after publishing: all three files present, an earlier install is offered the update, About shows 0.4.4, and Astrometrics stays smooth with an agent session running (no multi-second freezes, CPU well under the old 124%).
