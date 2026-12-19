# Smoke test results: v0.4.9 fixes

Nothing is published yet. The smoke test belongs to the v0.4.9 release. It is manual, after publishing:

- [ ] All three files are present (`.dmg`, `.deb`, `SHA256SUMS.txt`).
- [ ] An earlier install is offered the update.
- [ ] About shows 0.4.9.
- [ ] Free flight lists the sessions whose free turns did project work, in the intent list's row and detail.
- [ ] Astrometrics keeps one layout in the window, full screen, with the terminal open and at 1280×720; the ring is never cut off; Busiest names a real agent.

Stand-in evidence before release: the real-app Astrometrics shots checked element by element against the person's reference (`construction/build-and-test/reference/astrometrics-person-2026-12-19.png`), and the `test:visual` baselines (see `construction/build-and-test/test-results.md`, run 3).
