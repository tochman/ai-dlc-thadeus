# Unit Test Instructions: US-1501 Session journal

## Setup

vitest 5.1.0 is already installed; projects `main` (node) and `renderer` (jsdom, Swedish locale) are set up in `vitest.config.mjs`. Nothing to install.

## Scoped commands

```bash
npx vitest run --project main tests/main/journal.test.js tests/main/journalGit.test.js tests/main/journalSetting.test.js tests/main/journalPrivacy.test.js
npx vitest run --project renderer tests/renderer/projectJournalSection.test.jsx
```

Never a bare `npm test` here. Lint the changed files with `npx eslint <files>` and `npx prettier --check <files>`.

## Mocks and fixtures

- Clock: `vi.useFakeTimers()` and `vi.advanceTimersByTimeAsync()` for the 1 s batching (NFR3).
- Files: a fresh temp dir per test via `fs.mkdtemp(path.join(os.tmpdir(), 'journal-'))`, removed in `afterEach`.
- Git: an injected `exec` that returns canned `rev-parse`, branch and status output, or throws for the no-repo case.
- Privacy: every file in `tests/fixtures/agent-events/{claude,opencode}/*.json` (NFR1).
- Renderer: mock `window.api` journal calls as the other settings sections' tests do.

## Coverage

80% line coverage over `src/**` is checked by Build and Test on the full suite (`npx vitest run tests/ --coverage`), not in these scoped runs.
