# CD Configuration: US-0424

No change to the pipeline. US-0424 uses `.github/workflows/release.yml` as it stands.

| Event | Jobs that run |
|---|---|
| The story pull request `feat/US-0424` into `main` | `verify`: gitleaks, coverage tests, ESLint, Prettier, built-app end-to-end tests |
| The release pull request `release/v0.3.40` | `verify`, `build-mac`, `build-linux` |
| The tag `v0.3.40` on `main` | `verify`, `build-mac`, `build-linux`, `release` (`SHA256SUMS.txt`, GitHub release) |

Local evidence before the pull request: the full suite passed (229 files, 3654 tests), line coverage 95.15%, ESLint and Prettier clean (see `construction/build-and-test/`).
