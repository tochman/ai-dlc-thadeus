# Deployment strategy: US-0610 Planning views show every change at once

This is a desktop app, released by tag. There is no staging, no blue/green or canary, and no feature flag: the views read the same record, now with every layer shown.

1. Squash-merge the story PR into `main` once `verify` is green.
2. US-0610 ships in v0.4.5 with US-1504, US-1509 and US-0430. US-1505, US-1506 and US-0089 move to a new v0.4.6, as the person decided.
3. The gates, in order: the `.dmg` hand check, green CI on the release PR, the merge, then the tag `v0.4.5`.
4. Smoke test after publishing:
   - All three files are present.
   - An earlier install is offered the update.
   - About shows 0.4.5.
   - In Features, a story moved to a release shows there within a second with a "saved here" chip, and after Push now it shows "pushed" with its PR number.
