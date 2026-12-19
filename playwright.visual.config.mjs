// US-0099 FR4.1, FR4.2: the screenshot tests of the built app, compared with the committed baselines under
// tests/visual/__screenshots__. Run locally before a release with `npm run test:visual` (it builds first); refresh the
// baselines with `npm run test:visual -- --update-snapshots`. CI runs playwright.config.mjs (testDir tests/e2e) only,
// so these never run there (Q5 B).
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/visual',
  outputDir: 'tests/.tmp/visual-results', // the diffs of a failed run, ignored by git
  snapshotPathTemplate: 'tests/visual/__screenshots__/{arg}{ext}',
  timeout: 120_000,
  workers: 1,
  reporter: 'list',
  expect: {
    // ponytail: 1% of the pixels may differ (font antialiasing between runs); a layout shift or a cut ring moves far more.
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled', caret: 'hide' }
  }
});
