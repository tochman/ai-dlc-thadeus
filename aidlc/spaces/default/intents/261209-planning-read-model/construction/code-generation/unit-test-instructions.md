# Unit Test Instructions: US-0610

## Framework

vitest 5.1 with the existing projects in `vitest.config.mjs`: `main` (node) and `renderer` (jsdom, Swedish locale). No setup beyond `npm install`. No config change.

## Commands (run from the workspace root)

During the TDD loop, run only the file being worked on, for example:

```bash
npx vitest run --project main tests/main/planningRecord.test.js
```

Main-process tests for this story:

```bash
npx vitest run --project main tests/main/planningRecord.test.js tests/main/planningSync.test.js tests/main/features.test.js tests/main/ipc.test.js tests/main/i18nKeys.test.js
```

Renderer tests for this story:

```bash
npx vitest run --project renderer tests/renderer/FeaturesView.test.jsx tests/renderer/useFeatures.test.jsx
```

Perf (NFR4), as its own command:

```bash
npm run perf:check
```

## Scope (Standard strategy)

- `planningRecord.test.js`: the `pushed` state and `markPushed` (about 3 tests).
- `planningSync.test.js`: push marks entries as pushed and keeps the PR, `dropHeld`, `recordText`/`recordList`, and the US-0059 suite rewired through the record (about 10).
- `features.test.js`: the three layers and the `sync` map (about 6).
- `ipc.test.js`: ref and record watching, the debounce, the 5-minute fetch, offline, `fetchedAt` (about 6).
- `FeaturesView.test.jsx`: chips per state, legend, last fetch, conflict link (about 6).

Each covers the happy path and at least two edge cases: an offline fetch, a failed `gh` call, a conflict entry left alone, a base that does not hold the text yet.

## Mocking

Use the real temporary git repositories already used in `planningSync.test.js` (with a bare `origin`). Mock `gh` the same way as the existing `openPull` tests. In `ipc.test.js`, keep the existing `planningSync` mock and use fake timers for the 5-minute tick and the 300 ms debounce. Mock `net.isOnline` for offline.

## Test data

Feature-doc fixtures are created inside each test's temporary repo. The record goes in a temporary `userData` folder that is reset between tests.

## Coverage

The project floor is 80% line coverage (v8, `src/**`). Build and Test checks it on the full suite with `npx vitest run tests/ --coverage`. A targeted run here does not judge it.
