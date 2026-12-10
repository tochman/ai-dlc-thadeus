# Build Instructions: US-1506

## Prerequisites

Node 22 (nvm), the repository's `npm ci`. No new dependencies, environment variables or services.

## Build

The story adds no build step. CI's `verify` job runs:

```bash
npx eslint .
npx prettier --check .
npx vitest run tests/ --coverage
```

For a pull request on a `release/vX.Y.Z` branch, `build-mac` and `build-linux` also package the app.

## Checking it

- ESLint and Prettier exit 0.
- The full suite passes, with line coverage at or above 80% (v8, `src/**`).

## Troubleshooting

- When the machine is busy, timed renderer tests can fail on timeouts. Run those files again on their own before calling it a failure.
- `tests/main/fileWrite.test.js` SD36 lists every module that writes with `writeAtomic`. A new writer has to be added there.
