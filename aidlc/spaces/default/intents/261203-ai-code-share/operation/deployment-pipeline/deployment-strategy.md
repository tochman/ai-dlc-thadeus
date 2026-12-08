# Deployment Strategy: US-1306

- **Delivery:** merge to `main`; users get it with the next release tag (v0.3.39), through the app's updater.
- **Exposure:** opt-in. The project setting `aiShare` is off by default; while off, `project:aiShare` reads nothing and returns `{ off: true }` (FR1, NFR2). This is the story's only "flag".
- **Gates:** green `verify` on the story PR; a diff check against `main` for unexpected deletions before merge.
- **Smoke check after release (manual):** turn the setting on in a project with merged PRs; the story, epic, release and Velocity views show the split; turning it off hides it again.
