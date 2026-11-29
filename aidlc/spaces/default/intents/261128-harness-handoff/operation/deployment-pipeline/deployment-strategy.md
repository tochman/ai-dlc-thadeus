# Deployment Strategy — US-0807

## Release model

T.H.A.D.E.U.S. is a locally installed Electron desktop app. Releases are immutable version tags on `main`, built for macOS (universal DMG) and Linux (DEB built on Ubuntu 22.04). There is no server traffic to shift, so blue/green, canary, and rolling deployment strategies do not apply. Users receive releases through the existing GitHub Release and app updater.

## Release sequence

1. Merge the version-bump release pull request after CI and macOS/Linux packaging pass.
2. Perform the manual DMG check, including the updater offer and installed version in About.
3. Create the matching `vX.Y.Z` tag on `main` only after the checks pass.
4. Let the tag workflow verify, package, checksum, and publish the GitHub Release.
5. Confirm all release assets and run the post-publish updater smoke check.

Story and fix pull requests run verification only. The release pull request proves packaging before the tag; the tag is the publication trigger.

## Promotion gates

| Gate | Pass condition | Failure action |
|---|---|---|
| Pull-request verification | Coverage tests, ESLint, Prettier, gitleaks, and built-app Playwright tests pass. | Block merge and fix the failing check. |
| Release packaging | macOS DMG and Ubuntu 22.04 DEB build; Linux native-binary compatibility check passes. | Do not tag; fix the packaging issue and rerun the release pull request. |
| Pre-tag manual check | DMG installs/opens, updater offers the release when applicable, and About shows the expected version. | Do not tag; investigate and fix before release. |
| Published-release smoke check | DMG, DEB, and `SHA256SUMS.txt` exist; updater offers the update; installed app reports the new version. | Mark the release prerelease and follow the rollback runbook. |

The local feature toggle selected for US-0807 is app-managed, not remotely orchestrated. It does not add a staged rollout or change these gates.
