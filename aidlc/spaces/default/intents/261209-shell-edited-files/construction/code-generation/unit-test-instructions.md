# Testinstruktioner — US-0093

## Ramverk

Vitest 5.1, projektet `main` (node). Ingen ny konfiguration behövs.

## Köra testerna för den här ändringen

```bash
npx vitest run --project main tests/main/freeSessions.test.js
```

Under TDD-loopen körs bara den här filen. Hela sviten körs en gång före godkännandet i Build and Test.

## Täckning

Projektets golv är 80 % radtäckning över `src/**`. Build and Test kontrollerar det på hela sviten.

## Mockning och testdata

Följ hur `freeSessions.test.js` redan matar in journalrader och git-svar: commitarnas ändrade filer stubbas eller kommer från ett temporärt git-repo, aldrig från ett riktigt projekt.

## Förväntade tester

1. Filer ändrade i sessionens commits listas.
2. En fil från både Edit och en commit står en gång.
3. En session utan commits listar samma filer som i dag.
