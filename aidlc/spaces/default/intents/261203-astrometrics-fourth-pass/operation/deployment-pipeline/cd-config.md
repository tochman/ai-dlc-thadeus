# CD configuration: US-0425

No pipeline change. US-0425 touches only the renderer (`scene.js`, `PulseView.jsx`, `theme.css`) and its tests. It adds no dependency, no build setting and no packaging change, so the existing `.github/workflows/release.yml` ships it as it is.

| Event | Jobs that run | Publishes |
|---|---|---|
| `feat/US-0425` PR into `main` | `verify`: gitleaks, coverage tests, ESLint, Prettier, built-app e2e | No |
| `release/v0.3.41` PR into `main` | `verify`, `build-mac` (universal `.dmg`), `build-linux` (`.deb`, glibc check) | No |
| Tag `v0.3.41` on `main` | `verify` (tag vs `package.json`), `build-mac`, `build-linux`, `release` (`SHA256SUMS.txt`, GitHub release, `--generate-notes`) | Yes |

## Environment promotion

Local checks (done in Build and Test: 233/233 test files, 95.29% lines, ESLint and Prettier clean, build passes) → story PR → release PR → tag. No staging environment.

## Feature flags

None. The change is visual and has no runtime switch; reduced motion is the person's OS setting, read through `prefers-reduced-motion`.
