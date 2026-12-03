# CD Configuration: US-1307

No change to the pipeline. US-1307 ships through `.github/workflows/release.yml` as it is now.

| Event | Jobs that run |
|---|---|
| The story pull request `feat/US-1307` into `main` | `verify`: gitleaks, coverage tests, ESLint, Prettier, built-app end-to-end tests |
| The release pull request `release/v0.3.40` | `verify`, `build-mac`, `build-linux` |
| The tag `v0.3.40` on `main` | `verify`, `build-mac`, `build-linux`, `release` (`SHA256SUMS.txt`, GitHub release) |

Local results before the pull request, after merging `main`: the full suite passed (233 files, 3700 tests, 1 skipped), line coverage was 95.28 %, and ESLint and Prettier were clean (see `construction/build-and-test/`).
