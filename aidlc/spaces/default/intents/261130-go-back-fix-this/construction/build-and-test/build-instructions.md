# Build Instructions: US-0511 and US-0512

**Collaborator:** aidlc-quality-agent

- Install: `npm ci`.
- Run in development: `npm run dev`, open a project with an intent in flight, open its pipeline (Go back here) or a NOT-READY review and the Timeline (Fix this).
- Package: `npm run dist` builds the macOS `.dmg`. Nothing in these stories changes packaging.
- Checks: `npx vitest run tests/ --coverage`, `npx eslint .`, `npx prettier --check .`.
- No new dependency, environment variable or migration.
