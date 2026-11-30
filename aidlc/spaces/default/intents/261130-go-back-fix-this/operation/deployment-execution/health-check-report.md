# Health Check Report: Go back here and Fix this

**Collaborator:** aidlc-pipeline-deploy-agent

- A desktop app has no running service to check. Health is the release checks: CI `verify` on the release pull request, then the tag's `build-mac`, `build-linux` and `release` jobs.
- Rollback is fix forward: mark a broken v0.3.35 as a prerelease and ship the fix as v0.3.36.
