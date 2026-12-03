# Rollback runbook: US-0425

Rollback is fix forward, as the team's Deployment practice sets it.

1. **Stop the updater offering it:** `gh release edit v0.3.41 --prerelease`. The tag is never deleted.
2. **Record the fault:** add a story to `docs/features/epic-00-fixes.md`.
3. **Fix forward:** run the fix on the `quick-fix` plan (test first), and ship it as the next patch, v0.3.42.
4. **Before the patch exists:** a person can install v0.3.40 from its GitHub release by hand.

Signals that call for it: Astrometrics fails to draw, the frame rate drops visibly, or any emoji or markdown appears in the ring.

The blast radius is the Astrometrics view only: no data, settings or files are changed by this story, so there is nothing to migrate back.
