# Rollback runbook: US-0306 Live unit graph

Fix forward, as for every release.

1. Mark the broken release as a prerelease: `gh release edit v0.3.39 --prerelease`. The updater stops offering it.
2. Write the fix as an EPIC-00 story in `docs/features/epic-00-fixes.md`.
3. Ship it as the next patch, v0.3.40. The tag is not deleted.

Nothing else to undo: no data migration, no stored format change, no setting. The graph reads data the app already loads, so an older version reads the same records.
