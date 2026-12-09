# Bygginstruktioner — US-0092

## Förutsättningar

- Node.js enligt `.nvmrc` (`nvm use`), npm och git, på macOS eller Linux.
- `npm install` (bygger också om `node-pty` för Electron).

## Bygga och kontrollera

```bash
npm run lint           # ESLint
npm run format:check   # Prettier
npx vitest run tests/ --coverage   # hela sviten med 80 % radtäckningsgolv
```

Ändringen rör bara main-processen (`src/main/agentAdapters.js`, `journal.js`, `journalBackfill.js`). Den behöver ingen ny miljövariabel, konfiguration eller tjänst. Paketen (`npm run build`, `npm run build:linux`) påverkas inte och byggs i release-flödet.

## Felsökning

- Testerna kräver Node-versionen i `.nvmrc`. På äldre versioner startar vissa tester inte.
- `scripts`-projektets tidsatta hooktester kan vara långsamma på en belastad maskin. De körs sist och får två omförsök.
