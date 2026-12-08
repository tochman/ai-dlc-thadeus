# Health Check Report: US-1306

No service to check: this is a desktop app. Health at merge means the `verify` job on #218 is green (tests with coverage, ESLint, Prettier, gitleaks, built-app end-to-end tests). After v0.3.39 is released, the release smoke test applies: all three files present, the update offered, and About showing the new version.

Rollback: switch AI share off, or delete `.thadeus/ai-share.json`. A broken release is marked as a prerelease and fixed forward in v0.3.40.
