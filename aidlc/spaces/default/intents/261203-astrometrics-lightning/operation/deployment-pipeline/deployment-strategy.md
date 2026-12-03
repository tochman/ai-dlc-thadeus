# Deployment Strategy: US-0424

- **Strategy:** the desktop app ships whole in a tagged release. There is no blue/green, canary or staging; users get the update through the in-app updater.
- **Release:** US-0424 goes into v0.3.40, together with US-0059, US-0060, US-1307 and US-0308 (`docs/releases/0.3.40.md`).
- **Gates, in order:** green `verify` on the story pull request, squash-merge into `main`; later the release pull request, the hand check of the `.dmg`, the merge and the tag.
- **Feature flags:** none. The change is visual only (the Astrometrics view) and needs no flag.
- **After the release:** the manual smoke test from `team.md`: three files present, the update offered to an earlier install, the new version in About. Open the Astrometrics view and check the bolts, the elbow and the tilt.
