# Testinstruktioner — US-0092

## Ramverk

Vitest 5.1, projektet `main` (node). Ingen ny konfiguration behövs.

## Köra testerna för den här ändringen

```bash
npx vitest run --project main tests/main/agentAdapters.test.js tests/main/journal.test.js tests/main/journalBackfill.test.js
```

Under TDD-loopen körs bara den testfil man arbetar med. Hela sviten körs en gång före godkännandet i Build and Test.

## Täckning

Projektets golv är 80 % radtäckning över `src/**`. Build and Test kontrollerar det på hela sviten, inte på den här körningen.

## Mockning och testdata

- Adaptern: anropa Claude-adaptern med en hookdata-post som har `session_id`. Ingen mock behövs.
- Journal och ombyggnad: använd en temporär katalog (som de befintliga testerna i `journalBackfill.test.js`) med en hook-journal under ett kanal-id och ett transkript under Claudes id. Rör aldrig ett riktigt projekt.

## Förväntade tester

1. Adaptern sätter `harnessSessionId` från `session_id`.
2. Journalen behåller `harnessSessionId`.
3. Ombyggnaden hoppar över ett transkript som en hook-journal redan anger.
4. Ombyggnaden bygger fortfarande om ett transkript som ingen hook-journal anger.
