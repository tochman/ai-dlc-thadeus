# Build Instructions: US-0308

No build change: no new dependency and no new config. The new locale keys `intents.tabs.replay` and `intents.replay.*` live in `sv.json` and `en.json`.

```bash
npm ci
npm run build          # renderer bundle, as before
npm start              # open an intent and pick the Replay tab
```
