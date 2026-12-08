# CD Configuration: US-1306

No new pipeline. The story uses `.github/workflows/release.yml` as it is.

- **Story PR into `main`:** only the `verify` job runs: gitleaks, coverage tests (80% line floor), ESLint, Prettier, built-app end-to-end tests.
- **Merge:** squash-merge `feat/US-1306` into `main` with `US-1306` and the PR number in the subject.
- **Release (separate workflow, next patch v0.3.39):** the `release/v0.3.39` PR also runs `build-mac` and `build-linux`; the tag `v0.3.39` runs `verify`, both builds and `release` (SHA256SUMS.txt, GitHub release).
- **Changes in this story:** none to `.github/`, `package.json` scripts or build config. Nothing is written to `aidlc/` or git at runtime; the cache lives in `.thadeus/ai-share.json`.
