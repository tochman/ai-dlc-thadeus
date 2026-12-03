# Deployment strategy: US-0425

1. Merge `main` into `feat/US-0425` (it is about 4 commits behind) and rerun the scoped tests, ESLint and Prettier.
2. Open the story PR, check its diff against `main` for unexpected deletions, and squash-merge it as one commit with `US-0425` in the subject.
3. US-0425 goes into v0.3.41 with the other stories planned for it (`docs/releases/0.3.41.md`). The release is its own workflow: a `release/v0.3.41` PR bumps `package.json` and marks the stories "Released in v0.3.41"; after its CI is green and the `.dmg` is checked by hand, it merges and the tag `v0.3.41` is placed.
4. After publishing, the manual smoke test: all three files present, an earlier install is offered the update, About shows 0.3.41. For this story, also open Astrometrics and check: smooth glowing bolts, no emoji or markdown in the ring, no overlapping labels, zoom pills under the focus dropdown, zoom out to 50%.

Rollout is all at once through the updater; a desktop release has no canary or blue/green.
