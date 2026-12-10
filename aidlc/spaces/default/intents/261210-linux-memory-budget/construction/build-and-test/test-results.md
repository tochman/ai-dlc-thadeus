# Test Results: US-0094

| Check | Result |
|---|---|
| Full suite, local (`npx vitest run tests/ --coverage`) | 4422 passed, 2 failed, 1 skipped. Both failures cleared, see below. Coverage threshold met. |
| `tests/main/ipc.test.js` "resolves the promotion" | Failed under full-suite load; passes on its own (2 passed). Load flake, unrelated to this change. |
| `tests/main/featureDocsStatus.test.js` | Failed only because the unpublished `v0.4.6` tag existed; passes (10/10) after the tag was removed. |
| ESLint, Prettier (changed files; `src tests docs`) | Pass |
| CI verify on PR #272 (run 48554919456) | Pass |
| Linux perf check (CI, `--steady`) | memoryMb 378.59 (budget 381), main idle 202.6, renderer idle 176.0. idleCpu 0.21 (budget 0.5). |

Before, on US-1506's PR: memoryMb 400.13 (main 223.7, renderer 176.4). After: main is down 21 MB on Linux, which brings memoryMb back under budget. The budget is unchanged.

Headroom is only 2.4 MB, the same as before US-1506 (380.28). A small future increase in main will trip the check again.

## After merge with main

The app had committed US-0094's docs to `main` (still 🚧). This caused a conflict in `docs/FEATURES.md` and `docs/features/epic-00-fixes.md`. The branch's ✅ Done lines were kept, and the docs check passes.
