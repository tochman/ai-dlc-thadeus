# Spårbarhet — US-0089

**Utfall: godkänt med en begränsning.** Alla acceptanskriterier har test; AC3 gäller vyn bara för berättelsemärket.

| ID | Kriterium | Steg | Fil |
|---|---|---|---|
| US-0089-AC1 | Planeringssteg märks `planning`, skilt från bygge | code-generation | `src/main/auditTurns.js`, `src/shared/turnKind.js`, `tests/main/{auditTurns,turnKind}.test.js` |
| US-0089-AC2 | Sessioner som skapar berättelser märks `stories` | code-generation | `src/shared/turnKind.js`, `src/main/freeSessions.js`, `tests/main/freeSessions.test.js` |
| US-0089-AC3 | Märket syns och kostnaden flyttas ur Free flight | code-generation | `src/main/{ipc,tokenReadings,speckitTokens}.js`, `src/renderer/FreeFlightView.jsx`, `tests/renderer/FreeFlightView.test.jsx` (planeringsmärket visas inte i någon vy) |
| US-0089-AC4 | Övriga sessioner behåller `aidlc`/`speckit`/`free` | code-generation | `tests/main/{turnKind,freeSessions}.test.js` |
| US-0089-AC5 | Texter via `t()` på svenska och engelska | code-generation | `src/shared/locales/{sv,en}.json`, `tests/main/i18nKeys.test.js` |
| US-0089-AC6 | Underkänt test före lagningen, sviten grön | code-generation, build-and-test | `test-results.md` |
