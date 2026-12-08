# Build Instructions: US-0216

No build change and no new dependency.

- Install: `npm ci`.
- Full suite with coverage: `npx vitest run tests/ --coverage` (80% line floor, `vitest.config.mjs`).
- Targeted: see `construction/code-generation/unit-test-instructions.md`.
- Lint and format: `npx eslint <changed files>`, `npx prettier --check <changed files>`.
- Packaging (`.dmg`, `.deb`) is unchanged and proven in the release pull request.
