# Build Instructions: US-0610

## Prerequisites

Node and npm as in `package.json`. Run `npm ci` once. No new dependency comes with this story. No environment variables or local services are needed.

## Build

```bash
npx electron-vite build
```

This builds the main, preload and renderer bundles into `out/`, which the e2e tests use. The packaged app is built with `npm run build:mac` (or `build:linux`), which CI runs only on `release/vX.Y.Z` pull requests.

## Checks

```bash
npm run lint
npx prettier --check src tests
npx vitest run tests/ --coverage
npx playwright test
npm run perf:check
```

## Troubleshooting

- The e2e tests need a fresh `out/`. Run the build again after any source change.
- `perf:check` can come out noisy on a busy machine. Run it again before acting on one borderline figure; never raise a budget.
