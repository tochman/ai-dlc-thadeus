# Deployment Pipeline Questions: US-0511, US-0512

**Collaborator:** aidlc-pipeline-deploy-agent

Every question this stage asks is already answered by the team's affirmed practices in `team.md` (Deployment), so none is put to the person.

1. Deployment strategy? Desktop release: tag `vX.Y.Z` on `main` drives `release.yml`. [memory: team.md Deployment]
2. Environment promotion gates? No staging. `.dmg` hand check, green CI on the release pull request, merge, tag. [memory: team.md Deployment]
3. Approval for production? The person merges the release pull request and places the tag. [memory: team.md Deployment]
4. Rollback? Fix forward; mark the release as a prerelease, ship the next patch. [memory: team.md Deployment]
