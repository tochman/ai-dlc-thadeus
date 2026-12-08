# CD Configuration: US-0511 Go back here, US-0512 Fix this

**Collaborator:** aidlc-pipeline-deploy-agent

## Pipeline

No change. `.github/workflows/release.yml` already covers these stories:

- Story pull requests into `release/v0.3.35` and `main` run `verify`: gitleaks, coverage tests, ESLint, Prettier, built-app end-to-end tests.
- The `release/v0.3.35` pull request also runs `build-mac` and `build-linux`, so packaging is proven before the tag.
- The tag `v0.3.35` runs `verify`, both builds and `release` (`SHA256SUMS.txt`, GitHub release with `--generate-notes`).

## Why nothing changes

Both stories are renderer and shared-module changes (new dialog, hook and helpers, plus locale keys). No new environment variable, secret, native module, build step or packaged file.
