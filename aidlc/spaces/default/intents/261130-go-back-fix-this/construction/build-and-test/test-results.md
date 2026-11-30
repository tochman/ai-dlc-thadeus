# Test Results: US-0511 and US-0512

**Collaborator:** aidlc-quality-agent

Run on 2026-11-30, branch `release/v0.3.35` after merging `main` into it (merge `6ee9747`), `npx vitest run tests/ --coverage --coverage.reportOnFailure`.

- **Suite:** 3,471 passed, 2 failed, 1 skipped (3,474 tests, 224 files).
- **Coverage (v8):** lines 94.43%, statements 92.58%, branches 86%, functions 90.52%. No threshold failed. New files `quoted.js`, `fixRequest.js`, `useAgentAvailability.js`, `GoBackDialog.jsx` all 100%; `Pipeline.jsx` 99.07%, `StoryComments.jsx` 100%, `teamActivity.js` 100%, `ResumeButton.jsx` 93.33%, `Timeline.jsx` 72.82% (no file floor; the total holds).
- **ESLint:** clean. **Prettier:** clean.
- **Environment:** renderer tests run in jsdom, not in a real browser; the dialog's look is checked by hand.

## The 2 failures (feature docs, not code)

- `releaseVersion` (2): the v0.3.35 slice table lists US-0511 and US-0512 while they are 🚧, and the "✅ Released in v0.3.35" markers are not written yet. The stories go ✅ in the feature-docs step; the release markers are written in the release pull request, before the tag.
