# Code Summary: US-0082, views load when they are first opened

All steps done, including Step 6a (the person's choice after Step 6 left the bundle at 2.45 MB).

## What was built

- `src/renderer/LazyView.jsx`: `lazyView(loader, pick?, Fallback?)` wraps `React.lazy` in `Suspense` and a small error boundary. Loading strip (`view-loading`, LCARS `Bar`, `aria-busy`) and an error with Try again (`view-load-error`, LCARS `Pill`). Try again builds a fresh `React.lazy`. `Fallback`, when given, renders with the same props while loading and after a failed load (used for inline text).
- `src/renderer/Markdown.jsx` (Step 6a): the only module that imports `react-markdown` and `remark-gfm`. `ArtifactReader.jsx` loads it through `lazyView`, so every importer of `FileContent`/`FileView` gets on-demand markdown. Inline mode shows the plain text until it loads. JSON and plain text render at once.
- `ProjectView.jsx`: `PulseView`, `VelocityView`, `PlansView` lazy. `IntentDetail.jsx`: `Waterfall`, `Replay`, `ArtifactReader`, `TokenView`, `TokenDetail`, `IntentVelocity` lazy.
- `sv.json`, `en.json`: `lazyView.loading`, `lazyView.failed`, `lazyView.retry`.
- New tests: `tests/renderer/LazyView.test.jsx` (7), `tests/renderer/ArtifactReader.test.jsx` (4), `tests/main/bundleSize.test.js` (1, green now).

## Main bundle (`index-*.js`, `npx electron-vite build`)

| | Bytes |
|---|---|
| Before | 3,189,315 |
| After Step 5 | 2,453,757 |
| After Step 6a | 1,864,472 (limit 2,097,152) |

The new `Markdown` chunk is 590 kB. The build warns that `ArtifactReader.jsx` is both lazy (IntentDetail) and static (eight other components), so it stays in the main bundle; the markdown libraries do not.

## Perf (`npm run perf`, against `docs/perf/baseline.md`, which is unchanged)

| Figure | Baseline | Now |
|---|---|---|
| startupMs | 910 | 560 |
| memoryStartRenderer (MB) | 107.3 | 102.3 |
| memoryIdleRenderer (MB) | 193.6 | 190.2 |
| memoryIdleMain (MB) | 166.1 | 181.9 |
| peakMemory (MB) | 601.3 | 554.9 |
| memoryViewPulseRenderer (MB) | 131.6 | 114.5 |

"No regression vs baseline." The figures are noisy, as the baseline itself notes.

## Existing tests changed (Step 7)

13 tests in 8 files met the loading strip before markdown or Replay had loaded. Each got one wait (`waitFor` until `view-loading` is gone, or `findByTestId`). Each file also got a `beforeAll` that imports the lazy module once, because the first load timed out at 1 s under parallel runs. No assertion was removed or loosened. The strip uses `aria-busy` instead of `role="status"`, because `role="status"` clashed with existing `getByRole('status')` queries.
Results: 378 tests in the 19 affected files pass. The 34 end-to-end tests pass, unchanged. ESLint and Prettier are clean.

## Loop-back 1 from Build and Test (Steps 10, 11)

Build and Test found 6 more tests in 3 files that missed the wait. They got the same fix: a `beforeAll` import, plus `findBy…` or `waitFor`. No assertion was removed or loosened, and no source code changed.

- `tests/renderer/AppAlerts.test.jsx`: 3 tests now wait with `findByText('Vilken fil?')` (markdown).
- `tests/renderer/TokenDetail.test.jsx`: 2 tests wait for `token-view`. The focus check on the detail heading now sits in a `waitFor`, because TokenDetail focuses its heading in an effect that runs after the lazy load.
- `tests/renderer/VelocityView.test.jsx`: 1 test waits with `findByTestId('velocity-intent')`.

`npx vitest run --project renderer`: 87 files, 1336 tests, all pass. No other test missed the wait.
