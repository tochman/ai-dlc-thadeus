# Build Instructions: US-0084, US-0085, US-0086

- `npm ci`, then `npx electron-vite build`. No new dependency and no build change.
- The Linux `.deb` is built by CI's `build-linux` job on the `release/v0.4.2` pull request; that build is the one for the Ubuntu hand check.
