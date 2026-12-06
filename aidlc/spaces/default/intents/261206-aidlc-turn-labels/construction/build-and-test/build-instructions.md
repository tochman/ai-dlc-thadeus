# Build Instructions: US-1508

- **Dependencies:** `npm ci` from the workspace root. This story adds none.
- **Environment:** none. No new env vars, config files or services.
- **Build:** this story changes main-process and shared code only (`src/main/auditTurns.js`, `src/main/freeSessions.js`, `src/main/ipc.js`, `src/shared/turnKind.js`, locales). `npm run build` bundles as before.
- **Verify:**

```bash
npx vitest run tests/ --coverage   # full suite + 80% line floor
npx eslint .
npx prettier --check .
```

- **Troubleshooting:** the `scripts` vitest project holds timed hook tests that retry twice. A one-off failure there under coverage load is the known flaky kind (see US-0057). Rerun before suspecting this change.
