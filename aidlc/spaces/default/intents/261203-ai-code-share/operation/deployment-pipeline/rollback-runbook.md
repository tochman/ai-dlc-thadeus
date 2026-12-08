# Rollback Runbook: US-1306

Rollback is fix forward (team.md, Deployment). The tag is never deleted.

1. **Quick off switch:** a user turns the project setting "AI share" off. The reader stops at once; no files outside `.thadeus/ai-share.json` were written. Deleting that file clears the cache safely.
2. **Broken release:** `gh release edit v0.3.39 --prerelease` so the updater stops offering it.
3. **Fix:** add an EPIC-00 story, fix on the `quick-fix` plan, ship as the next patch (v0.3.40).
4. **Before release (only on `main`):** revert the squash commit with `git revert <sha>` in its own PR.
5. **Verify:** `verify` green on the fix PR; the smoke check in `deployment-strategy.md` passes.
