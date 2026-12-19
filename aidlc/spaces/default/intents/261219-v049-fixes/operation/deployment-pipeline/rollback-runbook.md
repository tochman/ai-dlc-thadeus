# Rollback runbook: v0.4.9 fixes

Fix forward, as for every release.

1. Mark the broken release as a prerelease with `gh release edit v0.4.9 --prerelease`. The updater stops offering it.
2. Write the fix as an EPIC-00 story in `docs/features/epic-00-fixes.md`.
3. Ship the fix as the next patch, v0.4.10. The tag is not deleted.

Data: the free-session index moves to version 4, and an older index is rebuilt once from the journals. An older app that reads a version-4 index rebuilds it the same way, so going back a version needs no data repair. Journal entries gain changed-file and commit fields; they are additive and hold no prompt text.
