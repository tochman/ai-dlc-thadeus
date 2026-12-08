# CD Configuration: US-0305 Waterfall View

## Existing Pipeline

The project uses GitHub Actions (`.github/workflows/release.yml`) for CI/CD. No new pipeline configuration needed for this story.

### Release Workflow

- **Trigger**: Push of version tag `v*.*.*` (publishes to GitHub Release) or PR to `main` (test + build only)
- **Jobs**: verify (lint, test, secret scan, gitleaks), build-mac (universal .dmg), build-linux (.deb)
- **Artifacts**: macOS .dmg, Linux .deb, SHA256SUMS.txt
- **Publishing**: GitHub Release with `--generate-notes`, not as prerelease

### Quality Gates (verify job)

- Secret scan (gitleaks)
- Tag matches package.json version
- npm ci + coverage tests + ESLint + Prettier
- Built-app E2E tests

### No Changes Required

This story (US-0305) adds a renderer component. No new deployment configuration, environment variables, or infrastructure changes needed. The existing release workflow handles building and publishing the app with the new code.