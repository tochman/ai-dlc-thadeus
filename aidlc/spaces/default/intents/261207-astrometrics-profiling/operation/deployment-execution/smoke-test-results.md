# Smoke test results: US-0428

Not run yet: the smoke test runs after the v0.4.4 release is published.

Planned checks: the three release files present, an earlier install is offered the update, About shows 0.4.4, and Astrometrics stays smooth with an agent session running.

Local evidence before the release: full suite green with coverage (4,121 passed, lines 95.63%), ESLint and Prettier clean (`construction/build-and-test/test-results.md`). Visible-app traces under a three-agent load: worst freeze 6.9 s → 0.31 s, about 19 frames/s, main CPU 124% → 60% (`construction/code-generation/cost-ranking.md`).
