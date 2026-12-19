# Dashboards: v0.4.9 fixes

No external dashboard. The app is its own dashboard, and these stories change two of its views:

- **Free flight:** health metric is the count of free sessions shown against the sessions whose free turns changed files or made commits (US-0098); the error signal is a session that did project work and is missing, or one with only questions that shows.
- **Astrometrics:** health metric is the ring filling its stage in every layout; the error signal is a cut-off ring, overlapping labels or an "Other · Unknown" Busiest (US-0100).
- **Perf:** `perf:check` prints every budget figure against its baseline; it is the release's performance view.
