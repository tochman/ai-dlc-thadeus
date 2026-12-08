# Health Check Report: US-1501 Session journal

A desktop app has no service health checks. The journal checks its own health in the app:

- A failed write is logged, and the agent feed goes on (NFR2, tested).
- At 5 MB a session file gets one `capped` line, then no more writes (FR5, tested).
- On open, a cut-off last line is trimmed (FR4.1, tested).
- The project settings show the journal's status line (FR8, tested in jsdom).

Open:
- The live hand check of a journal (see `smoke-test-results.md`).
- The flaky `thadeusSync.test.js` watcher test. It was there before this story and is a candidate EPIC-00 fix.
