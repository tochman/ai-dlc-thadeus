# Build Instructions: US-1307

- Install: `npm ci` (Node as in `.nvmrc`/CI). No new dependency in this story.
- Environment: nothing new. The `project:teamInsights` handler reads git and the audit shards locally; nothing is written (FR4).
- Build: `npm run build` (electron-vite). Packaging (`.dmg`, `.deb`) runs only in the release pull request and on the tag.
- Verify: the full suite, ESLint and Prettier, as below.
- Troubleshooting: if `.thadeus/` files conflict after merging `main`, take ours; they are app churn.
