# Rollback Runbook: US-0424

Rollback is fix forward, as `team.md` sets it.

1. **Before the release:** if the merged story breaks `main`, revert its squash commit with `git revert <sha>` in its own pull request.
2. **After the release:** mark the release a prerelease with `gh release edit v0.3.40 --prerelease`, so the updater stops offering it. Do not delete the tag.
3. Write the fix as an EPIC-00 story and ship it as the next patch, v0.3.41.
4. **Check:** an install of v0.3.40 is no longer offered the broken build, and the patch passes the same `verify` job.

The change has no data, schema or settings migration, so nothing has to be undone on the user's machine.
