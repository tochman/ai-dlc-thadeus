# Observability Setup questions: v0.4.9 fixes

None. THADEUS is a desktop app with no hosted service, telemetry or on-call. Its health signals are the perf budgets in `scripts/perf.mjs`, the app's own log, and the release smoke test, all already set by the team's practice.
