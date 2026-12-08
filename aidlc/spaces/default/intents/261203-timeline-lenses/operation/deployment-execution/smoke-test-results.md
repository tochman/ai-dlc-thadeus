# Smoke test results: US-0307

Not run yet: the smoke test runs after the v0.3.39 release is published.

Planned checks: the three release files present, an earlier install is offered the update, About shows 0.3.39, the Timeline switches between Compact, Timeline and Full, a Compact group opens to its events, and the chosen lens is kept after a restart.

Local evidence before the release: full suite green with coverage (lines 95.07%), ESLint and Prettier clean, app builds (`construction/build-and-test/test-results.md`). One known timing flake in `thadeusSync.test.js`, unrelated to this story.
