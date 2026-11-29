# Release Pipeline Configuration — US-0807

## Existing workflow

No CD workflow change is required for US-0807. The desktop app already uses `.github/workflows/release.yml`:

| Trigger | Gates and outputs |
|---|---|
| Pull request to `main` | Gitleaks; `npm ci`; Vitest with the 80% line-coverage floor; ESLint; Prettier; built-app Playwright tests. |
| Pull request from `release/*` | The verification job, plus macOS DMG and Ubuntu 22.04 DEB packaging. |
| `v*.*.*` tag | Verify the tag matches `package.json`; run all verification and packaging; create `SHA256SUMS.txt`; publish the GitHub Release with both packages and generated notes. |

Story and fix pull requests verify only; pull requests do not publish. The release workflow uses read-only repository permissions for verification and grants `contents: write` only to the tag-triggered release job. No deployment secrets or third-party deployment service are needed for this local desktop app.

## Promotion and approvals

There are no dev, staging, or production environments to promote between. For a release: the release pull request must pass CI and package builds, be merged, and then have its matching version tag created on `main`. The built DMG is checked manually before tagging. Publishing is tag-driven; there is no separate hosted-production approval gate.

## Feature control

US-0807 uses a local, app-managed feature toggle. It does not depend on AppConfig, CloudWatch Evidently, or a remote flag service. The toggle is local to the app installation; it must not contain secrets. Normal released behavior should be enabled by default, with an explicit local disable path only if the implementation provides one. This stage documents the selected approach; it does not add a remote rollout or change the release workflow.
