# Testinstruktioner — US-0089

## Ramverk

Vitest 5.1, projekten `main` (node) och `renderer` (jsdom, svensk locale). Ingen ny konfiguration behövs.

## Köra testerna för den här ändringen

```bash
npx vitest run --project main tests/main/auditTurns.test.js tests/main/turnKind.test.js tests/main/freeSessions.test.js tests/main/tokenReadings.test.js
npx vitest run --project renderer tests/renderer/FreeFlightView.test.jsx
```

Under TDD-loopen körs bara filen som arbetas på. Hela sviten körs en gång före godkännandet i Build and Test.

## Täckning

Projektets golv är 80 % radtäckning över `src/**`. Build and Test kontrollerar det på hela sviten.

## Mockning och testdata

Följ hur testfilerna redan matar in audit-shards, journalrader och token-hinkar: små inbäddade exempel, aldrig ett riktigt projekts data. Vyns test använder samma `t()`-uppsättning som de andra renderer-testerna.

## Förväntade tester

1. En tur får stegets slug från en tidigare Stage-rad i shardet; utan sådan blir den `null`.
2. Planeringssteg ger `sub: 'planning'`, `user-stories` ger `'stories'`, byggsteg ger `null`.
3. `free`- och `speckit`-turer behåller sitt kind med `sub: null`.
4. En fri session som skrev en epic-fil får `sub: 'stories'`.
5. En fri session utan epic-filer listas som i dag.
6. En `stories`-sessions kostnad hamnar i `stories-`-hinken, utanför Free flight-summan.
7. Free flight visar märket för en `stories`-session.
8. Ingen märkning för en vanlig fri session.
