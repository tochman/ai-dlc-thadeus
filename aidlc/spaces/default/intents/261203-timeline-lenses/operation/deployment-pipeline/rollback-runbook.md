# Rollback runbook: US-0307 Timeline lenses

Fix forward, as for every release.

1. Mark the broken release as a prerelease: `gh release edit v0.3.39 --prerelease`. The updater stops offering it.
2. Write the fix as an EPIC-00 story in `docs/features/epic-00-fixes.md`.
3. Ship it as the next patch, v0.3.40. The tag is not deleted.

Nothing else to undo: no data migration and no change to stored records. The one new setting, `timelineLens`, is dropped by an older version's settings whitelist, which then shows the Timeline lens as before.
