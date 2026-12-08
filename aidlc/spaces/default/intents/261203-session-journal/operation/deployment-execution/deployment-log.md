# Deployment Log: US-1501 Session journal

Date: 2026-12-04. Target: `main`, by a squash-merged pull request (`team.md` Way of Working). Nothing is published: the v0.4.0 release workflow does that.

| Step | Result |
|---|---|
| Feature docs | US-1501 set to ✅ Done, for v0.4.0, in its story marker, the epic's **Status (2026-12-04)** line and the EPIC-15 row of `docs/FEATURES.md`. All 7 criteria ticked. `featureDocsStatus.test.js`: 10 passed. |
| Commit and push | Branch `feat/US-1501`: code, tests, feature docs and the intent record. |
| Pull request | Opened against `main`. Diff checked against `origin/main`: only this story's files. |
| Merge | Squash-merged once the diff check passed; local checks were green (no CI wait, as the team decided). |

Rollback: revert the squash commit on `main`. Nothing was released, so no prerelease marking is needed.
