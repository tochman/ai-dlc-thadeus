# Bygginstruktioner — US-0093

## Förutsättningar

Node.js enligt `.nvmrc` (`nvm use`), npm och git, på macOS eller Linux. Kör `npm install`.

## Bygga och kontrollera

```bash
npm run lint
npm run format:check
npx vitest run tests/ --coverage
```

Ändringen rör bara main-processen (`src/main/freeSessions.js`). Den behöver ingen ny miljövariabel eller konfiguration. Paketen byggs i release-flödet.

## Felsökning

Testerna kräver Node-versionen i `.nvmrc`. `scripts`-projektets tidsatta tester körs sist och får två omförsök.
