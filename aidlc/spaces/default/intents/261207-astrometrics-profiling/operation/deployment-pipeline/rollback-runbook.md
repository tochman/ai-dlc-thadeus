# Rollback runbook: US-0428 Astrometrics profiling

Fix forward, as for every release.

1. Mark the broken release as a prerelease: `gh release edit v0.4.4 --prerelease`. The updater stops offering it.
2. Write the fix as an EPIC-00 story in `docs/features/epic-00-fixes.md`.
3. Ship it as the next patch, v0.4.5. The tag is not deleted.

Nothing else to undo: no data migration, no stored format change. The audit cache and cost-refresh limit live in memory only.
