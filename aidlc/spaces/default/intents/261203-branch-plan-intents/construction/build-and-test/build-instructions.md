# Build Instructions: US-0059 and US-0060

## Prerequisites

- Node.js as pinned by the repository, and `npm ci` from the repository root.
- No new dependency, environment variable or local service: both fixes change only main-process modules.

## Build

The changed files (`src/main/planningSync.js`, `src/main/features.js`, `src/main/parsers/intents.js`, `src/main/projectService.js`) are plain CommonJS that Electron loads as they are, so nothing needs compiling. The renderer bundle is unchanged.

## Verify

```bash
npx eslint src/main tests/main
npx prettier --check src tests
npx vitest run tests/ --coverage
```

## Troubleshooting

- planningSync tests run in vitest's `scripts` project and take about two minutes. Run them as whole files, because filtering with `-t` gives a false TypeError.
- A failing coverage threshold on a run of only a few files is expected: the 80% floor counts all of `src/**`, so check it with the full-suite command.
