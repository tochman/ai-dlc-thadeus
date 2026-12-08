# Rollback Runbook: US-0305 Waterfall View

## Rollback Procedure

No new rollback procedure needed. The existing fix-forward strategy applies:

1. Mark broken release as prerelease: `gh release edit vX.Y.Z --prerelease`
2. This stops the updater from offering it
3. Fix becomes an EPIC-00 story
4. Fix ships as next patch version (v0.3.37)
5. Tag is not deleted

## No Infrastructure Changes

This story adds a renderer component only. No database migrations, API changes, or configuration changes that require rollback procedures.