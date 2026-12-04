# Build Instructions: US-1501 Session journal

- Install: `npm ci`. No new dependencies.
- Develop: `npm run dev`. The journal starts for each known project root and writes to `.thadeus/journal/`.
- Package: `npm run build`. This story adds no packaging step, so the `.dmg` and `.deb` builds are unchanged.
- No manual setup: the journal folder and its `.gitignore` (`*`) are created on the first write.
