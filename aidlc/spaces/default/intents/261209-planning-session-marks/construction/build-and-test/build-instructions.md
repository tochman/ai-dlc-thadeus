# Bygginstruktioner — US-0089

## Förutsättningar

Node.js enligt `.nvmrc` (`nvm use`), npm och git, på macOS eller Linux. Kör `npm install`.

## Bygga och kontrollera

```bash
npx eslint .
npx prettier --check .
npx vitest run tests/ --coverage
```

Ändringen rör main-processen (`auditTurns`, `freeSessions`, `ipc`, `tokenReadings`, `speckitTokens`), den delade `turnKind.js`, vyn `FreeFlightView.jsx` och två språkfiler. Den behöver ingen ny miljövariabel eller konfiguration. Paketen byggs i release-flödet.

## Felsökning

Testerna kräver Node-versionen i `.nvmrc`. `scripts`-projektets tidsatta tester körs sist och får två omförsök.
