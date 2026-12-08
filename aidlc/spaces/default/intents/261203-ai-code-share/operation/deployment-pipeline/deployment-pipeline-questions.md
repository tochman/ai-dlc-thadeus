# Deployment Pipeline Questions: US-1306

Every question this stage asks is already answered by the team's affirmed practices (`team.md`, Deployment). US-1306 adds no infrastructure, so no question is put to the person.

| Question | Answer | Source |
|---|---|---|
| Deployment strategy? | None for a story: the desktop app ships only on a `vX.Y.Z` tag. | team.md, Deployment |
| Promotion gates? | Story PR runs `verify`; the merge to `main`; the release is its own workflow. | team.md, Deployment |
| Production approval? | Hand `.dmg` check, green CI on the release PR, merge, tag. | team.md, Deployment |
| Rollback? | Fix forward; mark a bad release prerelease. | team.md, Deployment |
| Feature flags? | The project setting `aiShare`, off by default (FR1). | requirements FR1 |
