# Deployment Pipeline Questions: US-1307

This stage asked no questions. US-1307 changes the app's main-process parsers, IPC, settings, renderer views, locales, CSS and tests. The release pipeline in `.github/workflows/release.yml` already covers all of these. The deployment practice in `team.md` answers every question this stage would ask: there is no staging, a release is a tag placed after a release pull request, and rollback is fix forward.
