# Rollback Runbook: US-0309 Intent Spans (finish)

- **Before release**: revert the squash commit on `main` (`git revert <sha>` in its own PR).
- **After release**: fix forward. Mark the release as a prerelease (`gh release edit v0.3.37 --prerelease`) so the updater stops offering it, write the fix as an EPIC-00 story, ship it as the next patch. The tag is not deleted.
- **Data**: none to roll back. Spans are computed from the audit log at read time; nothing is stored.
