# Smoke Test Results: US-0308

- **Local, before the pull request:** the full suite passed (231 test files, 3678 tests), line coverage 95.19%, ESLint and Prettier clean.
- **After the last merge of `main`:** only `.thadeus` files came in, so no code changed. The targeted tests (feature docs, replay helpers, Replay, IntentDetail: 57 tests) passed again.
- **Release smoke test:** owed at the v0.3.40 tag, as `team.md` sets it: three files present, the update offered to an earlier install, the new version in About. Then open Replay on a finished intent: play with Space, drag the playhead, `[` and `]`, skip idle, the question ghost, Return to live on an intent in flight, and reduced motion.
- **NFR1, owed:** scrub `261119-spec-kit-framework` on an M1 and write the measured frame rate into the story (target 60 fps).
