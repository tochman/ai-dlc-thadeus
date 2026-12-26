# Test results: US-9903

Run on `fix/US-9903` after Code Generation approval, 2026-12-26.

| Check | Result |
|---|---|
| Full suite with coverage (`npx vitest run tests/ --coverage`) | exit 0: 4,558 passed, 1 skipped, 267 files; 95.87 % lines (floor 80 %) |
| ESLint (`npx eslint .`), Prettier (`npx prettier --check .`) | clean |
| Build and screenshots (`npm run test:visual`, the built app in Electron) | builds; 4/4 passed |

The commands in `../code-generation/unit-test-instructions.md` are part of the full suite and the screenshot run. Each new behaviour was seen failing first (developer's record in `../code-generation/code-summary.md`).

Not measured again here: frame times and memory; the figures in `code-summary.md` are the developer's.
