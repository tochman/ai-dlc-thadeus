# Build Instructions: US-0087

- **Dependencies:** `npm ci` from the workspace root. This fix adds none.
- **Environment:** none new.
- **Build:** main-process, renderer and locale changes only; `npm run build` bundles as before.
- **Verify:**

```bash
npx vitest run tests/ --coverage   # full suite + 80% line floor
npx eslint .
npx prettier --check .
```

- **Troubleshooting:** a one-off failure in the timed `scripts` tests under coverage load is the known flaky kind (US-0057). Rerun before suspecting this change.
