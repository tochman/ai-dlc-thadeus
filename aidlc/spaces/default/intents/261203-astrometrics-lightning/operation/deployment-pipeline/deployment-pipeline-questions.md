# Deployment Pipeline Questions: US-0424

No questions were needed. US-0424 changes only renderer code and tests, and the existing release pipeline in `.github/workflows/release.yml` already covers it. The deployment practice in `team.md` answers every question this stage asks: no staging, a release is a tag after a release pull request, and rollback is fix forward.
