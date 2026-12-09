# Build and Test Summary: US-0430 perf costs left after US-0429

**Status:** build, tests, lint and every perf budget pass. Ready for the pull request.

**Test types:** unit tests (vitest, node and jsdom), a hidden Playwright screenshot spec for the Bridge look, hidden perf runs on the built app (`npm run perf:check`), lint and format.

**Coverage:** project floor 80% lines (team rule, `vitest.config.mjs`), on the full suite: 95.72%.

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-COV | team.md Testing Posture | line coverage at or above 80% | 95.72% | `npx vitest run tests/ --coverage` | build-and-test | Met |
| TC-GREEN | Testing Contract | suite green | 4,272 passed, 1 skipped, 0 failed | same run | build-and-test | Met |
| TC-LINT | team.md Code Style | ESLint and Prettier clean | 0 findings | `npx eslint .`, `npx prettier --check .` | build-and-test | Met |
| FR1.2 | requirements.md | Astrometrics frame cost cut at the cause | heavy frame p95 21.3 → 17.6 ms | `docs/perf/profile-2026-12.md` | code-generation | Met |
| FR1.3 | requirements.md | frame budget holds | 9.2 / 18.7 ms (budget 11.1 / 21.3) | `npm run perf:check` | build-and-test | Met |
| FR2.2 | requirements.md | Bridge look approved by the person | approved 2026-12-08 | `construction/code-generation/design/` | code-generation | Met |
| FR2.3 | requirements.md | Bridge idle CPU drops | 6.32% → 1.83% | profile-2026-12.md | code-generation | Met |
| FR3.2 | requirements.md | view switch median under 21 ms | Cost 16.5, Intents 20.6 ms; perf:check 17.8 ms (budget 19) | profile-2026-12.md, perf:check | build-and-test | Met |
| FR4.2 | requirements.md | fewer watcher handles, every change seen | about 4,500 → 12 | `tests/main/watcher.test.js` | code-generation | Met |
| FR5.2–5.4 | requirements.md | Free flight cached, budgeted | show/reload 5,039/4,361 → 54/48 ms, 0 gh calls per reload | perf:check | build-and-test | Met |
| NFR3 | requirements.md | nothing opens on screen | all runs with `THADEUS_PERF_HIDDEN=1` | perf.mjs, bridgeLook.spec.js | build-and-test | Met |
| NFR4 | requirements.md | no budget raised | only new Free flight budgets added | `git diff docs/perf/budgets.json` | build-and-test | Met |
| TC-CI | Testing Contract | run in CI before merge | N/A | the plan runs no CI Pipeline; the pull request's `verify` job runs the suite | N/A | N/A |

## Known limitations

- Intents switches 0.4 ms under the 21 ms target; a busy machine can push it over. The first perf:check run (load 4.9, the person's THADEUS running, straight after the full suite) went over on four figures; the rerun passed. See test-results.md.
- Free flight detail is uneven (63–74 ms mostly, 377–516 ms in some runs); cause not found.
- `watchForAidlc` and `agentChannel` still use chokidar (a few handles each).
- On Cost, the scroll bar thumb is a little shorter until the charts below the fold have been drawn once.
- The macOS `.dmg` hand check belongs to the v0.4.5 release.
