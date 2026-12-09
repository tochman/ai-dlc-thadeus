# Rollback runbook: US-0610 Planning views show every change at once

Fix forward, as for every release.

1. Mark the broken release as a prerelease with `gh release edit v0.4.5 --prerelease`. The updater stops offering it.
2. Write the fix as an EPIC-00 story in `docs/features/epic-00-fixes.md`.
3. Ship the fix as the next patch, v0.4.6. The tag is not deleted.

Data: the planning record gains a `pushed` state and PR fields on its entries. Both are additive, and the entries leave the record once `main` holds their text. Nothing is migrated and nothing in the user's repository changes format, so fixing forward needs no data repair.
