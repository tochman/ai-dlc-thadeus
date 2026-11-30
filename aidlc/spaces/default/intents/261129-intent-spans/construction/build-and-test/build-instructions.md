# Build Instructions — US-0304 Intent spans

## Dependency installation
No new dependencies. The module uses only built-in JavaScript.

## Environment setup
No environment variables or config files needed. The module is pure (no fs, no Electron).

## Build commands
No separate build step. The module is consumed directly by the Electron/Vite build pipeline.

## Build verification
```bash
npx vitest run tests/main/spans.test.js
```

## Troubleshooting
- If tests fail on import, check that `src/main/parsers/spans.js` has no `fs` or Electron imports.
- If coverage is below 90%, review untested branches in spans.js.
path: aidlc/spaces/default/intents/261129-intent-spans/construction/build-and-test/build-instructions.md