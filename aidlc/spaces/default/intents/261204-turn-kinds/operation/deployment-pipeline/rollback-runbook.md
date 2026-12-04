# Rollback runbook: US-1502 Turn kinds

Fix forward, as for every release.

1. Mark the broken release as a prerelease: `gh release edit v0.4.0 --prerelease`. The updater stops offering it.
2. Write the fix as an EPIC-00 story in `docs/features/epic-00-fixes.md`.
3. Ship it as the next patch, v0.4.1. The tag is not deleted.

Nothing else to undo: no data migration. Journal lines written with the new `shard` field are still read by an older version, which ignores the extra field.
