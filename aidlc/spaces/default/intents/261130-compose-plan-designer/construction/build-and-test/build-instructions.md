# Build Instructions: US-0907

**Collaborator:** aidlc-quality-agent

- Install: `npm ci`.
- Run in development: `npm run dev`, open a project, go to Plans and pick a plan to open the designer.
- Package: `npm run dist` builds the macOS `.dmg`. Nothing in this story changes packaging.
- Checks: `npx vitest run tests/ --coverage`, `npx eslint .`, `npx prettier --check .`.
- No new dependency, environment variable or migration.
