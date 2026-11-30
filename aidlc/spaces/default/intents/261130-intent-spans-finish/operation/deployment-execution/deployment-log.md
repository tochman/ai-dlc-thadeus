# Deployment Log: US-0309

## Sources
- `operation/deployment-pipeline/cd-config.md`, `deployment-strategy.md` (cd-config, deployment-strategy)
- `construction/build-and-test/test-results.md` (build-test-results)
- environment-inventory: none. The desktop app has no hosted environments (`team.md` → Deployment).

## What was deployed
- `src/main/parsers/spans.js` and its tests, through PR #193 squash-merged into `main`.
- Feature docs: US-0309 ✅ Done, for v0.3.37 (story, epic Status line, FEATURES.md row, 0.3.37 Progress row).

## Steps
1. Pre-checks: 38 targeted tests, the full suite (94.77% lines), ESLint and Prettier were green at Build and Test.
2. PR #193 marked ready; its diff and deletions checked against `main`.
3. Squash-merged; the branch deleted locally and on GitHub; local `main` brought level with `origin/main`.

## Not done here
The release itself (the v0.3.37 release PR, the `.dmg` hand check, the tag) is its own workflow. No migrations, no stored data.
