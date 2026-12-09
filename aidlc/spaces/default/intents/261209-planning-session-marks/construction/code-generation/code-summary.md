# Kodsammanfattning — US-0089

Alla 13 steg i planen är klara, med TDD (Red sågs i varje steg, sedan Green).

## Ändringar

- `src/main/auditTurns.js` — varje tur bär `stage`: det `**Stage**` som senast syntes tidigare i samma shard, annars `null`.
- `src/shared/turnKind.js` — `BUILD_STAGES` och den exporterade `subOf(stage)`: `user-stories` ger `'stories'`, ett känt steg som inte är setup, bygge eller drift ger `'planning'`, annars `null`. `classifyTurns` sätter `sub` på varje tur. Bara audit-regeln känner steget, så de andra reglerna ger `null`.
- `src/main/freeSessions.js` — en fri session som skrev `docs/features/epic-*.md` får `sub: 'stories'`. Den nya `lastTurnBucket` ger `stories-<harness>-<sid>`, `free-<harness>-<sid>` eller `null`. `lastTurnFree` är nu ett tunt omslag kring den. En sessions `cost` summerar både `free-`- och `stories-`-hinken.
- `src/main/ipc.js` — vid turens slut väljs hinken med `lastTurnBucket`.
- `src/main/tokenReadings.js` — `tokenTotals` ger summan `stories` skild från `free`. Den räknas fortfarande in i `total`.
- `src/main/speckitTokens.js` — hinkens namnkontroll godtar också `stories-`.
- `src/renderer/FreeFlightView.jsx` — LCARS-märket `intent-badge` (`free-flight-kind`) syns i sessionsraden. En stories-session räknas inte in i Free flight-summan.
- `src/shared/locales/{sv,en}.json` — `freeFlight.kind.planning` och `freeFlight.kind.stories`.

## Avvikelser och kända gränser

- Hink-testet (steg 8) ligger i `tests/main/freeSessions.test.js` och inte i `tokenReadings.test.js`. `tokenTotals` och kostnadsflödet testas redan där (FR4.1, FR4.2).
- Befintliga `toEqual`-förväntningar i `turnKind.test.js` och `auditTurns.test.js` har fått `sub: null` respektive `stage: null`.
- `ponytail:` En stories-sessions kostnad per tur läses bara ur `stories-`-hinken. Turer före sessionens första skrivning i en epic-fil visar därför ingen kostnad per tur. Sessionens totalkostnad tar med båda hinkarna.
- Märket `planning` syns inte i Free flight, eftersom en fri session aldrig har AI-DLC-turer. Märket finns på turnivå (`sub`) för andra vyer att använda senare.
