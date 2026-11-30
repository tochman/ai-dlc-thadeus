# Test Results: US-0907

**Collaborator:** aidlc-quality-agent

Run on 2026-11-30, branch `release/v0.3.35`, `npx vitest run tests/ --coverage --coverage.reportOnFailure`.

- **Suite:** 3,424 passed, 3 failed, 1 skipped (3,428 tests, 220 files, 362 s).
- **Coverage (v8):** lines 94.41%, statements 92.55%, branches 85.91%, functions 90.48%. No per-file threshold failed. Touched files: `PlanDesigner.jsx` 92.66%, `ipc.js` 88.33%, `preload/index.js` 92.85%, `PlansView.jsx` 62.16% (no file floor; the total holds).
- **ESLint:** clean. **Prettier:** clean after the two fixes below.
- **Environment:** renderer tests run in jsdom, not in a real browser; the designer's look and animation are checked by hand.

## The 3 failures (feature docs, not code)

- `featureDocsStatus`: US-0907 is built but still 📋, and US-0304 is delivered but not ✅. Fixed in the feature-docs step before the pull request.
- `releaseVersion` (2): the "✅ Released in v0.3.35" markers. Written in the release pull request, before the tag.

## Fixed in this stage

- The first run had 5 failures. `theme.test.js` found amber on `.plan-designer-stage.is-skipped` (US-0907): amber is kept for the mark and the focus ring, so the dashed border is now coral.
- `theme.test.js` also found hex colours in `Waterfall.jsx` (US-0305, on this release branch only): they are now theme tokens (`--steel`, `--go`, `--steel-light`, `--coral`) set through `style`.
- Prettier: `Waterfall.jsx` and `IntentDetail.jsx` (both from US-0305) were reformatted.
