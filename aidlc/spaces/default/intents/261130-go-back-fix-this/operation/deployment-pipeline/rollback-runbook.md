# Rollback Runbook: US-0511, US-0512

**Collaborator:** aidlc-pipeline-deploy-agent

Fix forward, as `team.md` sets it:

1. Mark the broken release as a prerelease: `gh release edit v0.3.35 --prerelease`. The updater stops offering it.
2. The fix becomes an EPIC-00 story and ships as v0.3.36. The tag is not deleted.

No data, settings or files are migrated by these stories. Both buttons only type a line into the agent tab without Enter, so an older version simply lacks them; nothing has to be undone on a downgrade.
