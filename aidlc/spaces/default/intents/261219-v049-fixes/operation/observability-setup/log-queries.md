# Log queries: v0.4.9 fixes

The app logs to the Electron main process's console and log file. Useful checks after installing v0.4.9:

- A broken free-session index is logged when it is read; one rebuild from version 3 to 4 is expected on first start, and no repeat after.
- A journal entry carries changed-file paths, git heads and a "shell wrote" flag, never prompt or command text; reading a `.thadeus/` journal line shows this.
- Astrometrics: "The view could not be loaded" in the view is the error to watch (the reduced-motion crash fixed in U3).
