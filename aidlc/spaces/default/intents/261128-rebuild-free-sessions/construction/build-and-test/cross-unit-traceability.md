# Cross-Unit Traceability — US-1504

One piece of work, no Units. Each requirement and where it is tested:

| Requirement | Code | Tests |
|---|---|---|
| FR1.1–FR1.3 | `journalBackfill.js` (transcript to lines) | `journalBackfill.test.js` |
| FR2.1–FR2.2 | `journalBackfill.js` (`createBackfill`), `ipc.js`, `FreeFlightView.jsx` | `journalBackfill.test.js`, `FreeFlightView.test.jsx` |
| FR3.1 | `journalBackfill.js` (full first pass, cap) | `journalBackfill.test.js` |
| FR4.1–FR4.2 | `journalBackfill.js` (`planBackfill`) | `journalBackfill.test.js` |
| FR5.1–FR5.2 | `journalBackfill.js` (safe replace), `freeSessions.js`, `FreeFlightView.jsx` | `journalBackfill.test.js`, `freeSessions.test.js`, `FreeFlightView.test.jsx` |
| FR6.1–FR6.2 | `freeSessions.js`, `FreeFlightView.jsx` | `freeSessions.test.js`, `FreeFlightView.test.jsx` |
| FR7.1–FR7.3 | spike in the story; `opencodeDb.js`, `journalBackfill.js` | `journalBackfill.test.js` |
| NFR1 | `transcriptDirOf`, `listTranscripts` | `journalBackfill.test.js` |
| NFR2 | deferred, chunked first pass | `journalBackfill.test.js` |
| NFR3 | size and mtime skip | `journalBackfill.test.js` (500 entries, under 1 s) |
| NFR4 | locales, coverage | `i18nKeys.test.js`, full suite 95.68% lines |
