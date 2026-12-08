# Test results (US-0428, 2026-12-08)

Branch `feat/US-0428`, run once at the end of the work.

| Check | Command | Result |
|---|---|---|
| Unit and component tests | `npx vitest run tests/ --coverage` | 256 files; 4,121 passed, 1 skipped, 0 failed |
| Line coverage (v8, floor 80%) | same run | 95.63% lines (93.81% statements, 87.14% branches, 91.77% functions) |
| ESLint | `npx eslint .` | clean |
| Prettier | `npx prettier --check .` | clean (after `--write` on `tests/renderer/pulseScene.test.jsx`) |

## Fixed on the way

- `tests/renderer/pulseScene.test.jsx`: 14 tests checked the old drawing (blurred bolts, per-segment root strokes, the flat ring drawn to the screen, every sphere in the bolt clip, raw `drawImage` counts, a freed ring canvas read after the fact). Rewritten to check the intended behaviour: the ring painted once into a cached picture (flat and tilted) and stamped once per frame, zoom applied inside that picture, cross-fade alphas on the stamps with the new picture reused, haloed strokes and stamped blobs with no blur, the tip's glow disc, the root in at most 3 tapering paths with no seam, bolts starting on the sphere rim and clipped only by nearby spheres (none for a lone agent), 4 strokes per bolt, and reduced motion.
- The first full run had 6 failures in `tests/main/ipc.test.js`: its service mock lacked the new `clearAuditCache` export. Added it to the mock, and the close test now checks it is called.

## New tests

- `tests/renderer/memoByValue.test.jsx`: `sameValue` (equal, different, cheap paths without JSON, the JSON cache) and `memoByValue`.
- `tests/main/auditCache.test.js`: `splitFinished`/`parseAuditFrom`, plus the shard cache in `loadAuditEvents` (tail-only read on growth, no read when unchanged, full read after a shrink or `clearAuditCache`, a removed shard dropped).
- `tests/main/coalesced.test.js`: the cost refresh coalescing (moved from `ipc.js` to `src/main/coalesced.js` so it can be tested alone).
- `tests/main/ignoreChecker.test.js`: `createIgnoreChecker` (now exported from `watcher.js`), including the per-file fallback when git dies.
- `tests/main/usageSnapshot.test.js`: `isOwnSnapshotWrite`.
- `tests/renderer/pulseStrikeLag.test.jsx`: `STRIKE_LAG_MS` skipping and live links ranked by strike start. Checked that this test fails when `liveLinks` goes back to ranking by touch time.
- `tests/renderer/pulseSprites.test.jsx`: `releaseSprites` frees the glow blob sprites, the file label cache and the ring picture.

No flaky or unrelated failures were seen.
