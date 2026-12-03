# Health check report: US-0307

No running service to check. The app's health after release is the manual smoke test above. No new dependency, environment variable or migration; `package.json` unchanged. An older version drops the unknown `timelineLens` setting. Rollback is fix forward (`deployment-pipeline/rollback-runbook.md`).
