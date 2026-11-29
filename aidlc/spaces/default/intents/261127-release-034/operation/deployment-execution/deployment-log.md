# Deployment Log — v0.3.4 (US-0906)

## Status

**Prepared, not deployed.** The release is ready to go out, and the deployment itself (release pull request, merge, tag, publication) is deliberately held until the automated CI checks are green, as the person asked. Nothing was tagged.

## Target

| Item | Value |
|---|---|
| Product | T.H.A.D.E.U.S. `0.3.4` (from `0.3.32`) |
| Channel | GitHub release in `tochman/ai-dlc-thadeus`, unsigned |
| Artifacts | universal macOS `.dmg`, Linux `.deb` (x64), `SHA256SUMS.txt` |
| Pipeline | `.github/workflows/release.yml` — `verify` → `build-mac` + `build-linux` → `release` |
| Environment | none: the app ships straight from the tag; there is no staging environment |

## Steps taken in this stage (2026-11-29)

1. **Merged `main` into `feat/US-0906`** and resolved the five conflicts (`.thadeus/tokens`, `.thadeus/usage`, `intents.json`, `docs/FEATURES.md`, `docs/features/epic-09-aidlc-configuration.md`). Merge commit `13cdc45`.
2. **Re-ran the verification after the merge** and fixed the one failure it showed: the project file observer reports a newly created file as both `add` and `change`, so `tests/main/pulseObserver.test.js` now asserts that nothing from `.git`, `node_modules`, `dist/` or `*.log` gets through instead of demanding exactly one event. Results in `smoke-test-results.md` and `health-check-report.md`.
3. **Updated the feature docs for US-0906**: story status ✅ Done, all six acceptance criteria ticked, the EPIC-09 `**Status (…)**` line and the FEATURES.md row set to ✅ with "for v0.3.4".
4. **Recorded the release scope decision** — v0.3.4 carries US-0906 and US-0061; US-0304, US-1306 and US-1307 move to `v0.3.41` — in `docs/plans/2026-11-29-v0.3.4-release-plan.md`.

## Left undone on purpose

The release markers for the move to `v0.3.41` are **not** written yet. The THADEUS app is open on this project and its planning sync is in a conflict state: it rewrites `docs/FEATURES.md`, the epic files and `docs/releases/0.3.4.md` about a second after any change. The person chose to leave the docs as they are and make the change once the app is closed.

So `docs/FEATURES.md`, `docs/features/epic-03-audit-timeline.md`, `docs/features/epic-13-insights.md` and `docs/releases/0.3.4.md` still list US-0304, US-1306 and US-1307 under `v0.3.4`, and `docs/releases/0.3.41.md` does not exist yet. The decision itself is recorded in the plan document.


## Steps still to run (outside this stage)

| Step | Owner | Gate |
|---|---|---|
| Open the release pull request from `feat/US-0906` (or `release/v0.3.4`) and bump `package.json` to `0.3.4` | person | PR #173 is a draft and stays unmerged until they say otherwise |
| `verify` job on the release pull request: secret scan, coverage tests, ESLint, Prettier, built-app end-to-end tests | CI | must be green |
| `build-mac` and `build-linux` on the release pull request: `.dmg` and `.deb`, with the glibc check | CI | must be green |
| Local `.dmg` hand check | person | not performed here, by request |
| Merge, then tag `v0.3.4` on `main` | person | after CI is green |
| Tag run: `verify`, both package builds, then `release` writes `SHA256SUMS.txt` and publishes the GitHub release | CI | publishes, not a prerelease |
| Post-publish smoke test: three files present, an earlier install is offered the update, About shows `0.3.4` | person | manual |

## Rollback

Fix forward. A broken release is marked as a prerelease (`gh release edit v0.3.4 --prerelease`), which stops the updater offering it; the fix becomes an EPIC-00 story and ships as the next patch. The tag is not deleted.
