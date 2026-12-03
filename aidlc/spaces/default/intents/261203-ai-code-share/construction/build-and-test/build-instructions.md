# Build Instructions: US-1306

No new build step and no new dependency. The Electron app builds as before.

```
npm ci
npx eslint .
npx prettier --check .
npx vitest run tests/ --coverage
```

Packaging (`.dmg`, `.deb`) runs in CI only on a `release/vX.Y.Z` pull request and on the tag. This story's pull request runs the `verify` job.
