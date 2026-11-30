# Health Check Report: US-0309

## Sources
- `operation/deployment-pipeline/deployment-strategy.md` (deployment-strategy)

A desktop app has no running service to health-check. This story's health signals are:
- `main` stays green: the targeted parser tests pass after the merge.
- Coverage stays at or above 80% (94.77% measured at Build and Test; `spans.js` above 90%).
- Rollback: `operation/deployment-pipeline/rollback-runbook.md` (a revert PR before the release, fix forward after it).
