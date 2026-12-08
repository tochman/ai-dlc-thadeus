# Requirements Analysis Questions — Astrometrics ring silent on Linux, missing lightning and agents

## Q1. [Environment] Do file changes come from outside the app's agent tabs?

- As a developer using Astrometrics, I need to know whether file activity that should light up the ring is produced by external editors, terminals, or shell commands (outside the app's own agent tabs), or only by the app's embedded agents.
- **Why**: The Pulse file watcher only runs while an agent is actively working, so changes made outside an agent turn are missed on every platform.
  A. Only through the app's own agent tabs
  B. Through an external editor or terminal outside the app
  C. Both
  X. Other (please specify)

[Answer]: 3 - Both

## Q2. [Linux build mode] Packaged build or dev mode?

- On the Linux machine where Astrometrics stays dark: is the app running as a packaged build (.deb or AppImage) or in dev mode (`npm start`)?
- **Why**: chokidar's `fs.watch` (inotify) behavior differs between packaged and dev contexts, and polling may need different handling.
  A. Packaged build (.deb / AppImage)
  B. Dev mode (`npm start` or electron-vite)
  C. Both
  X. Other (please specify)

[Answer]: 1 - Packaged build (.deb / AppImage)

## Q3. [Lightning and agent words] Do bolts appear when an agent IS actively working?

- When an agent is actively working in a tab, do lightning bolts and agent words appear in the ring at all, even briefly?
- **Yes** → the issue is only the file watcher missing changes outside agent turns
- **No** → the bolts and agent words pipeline itself is broken on both platforms
  A. Yes, they appear when agents work
  B. No, they never appear even when agents work
  X. Other (please specify)

[Answer]: X - Not any more; they appeared in the previous release
