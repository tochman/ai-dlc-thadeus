# Smoke test results: US-0610

Nothing is published yet. The smoke test belongs to the v0.4.5 release. It is manual, after publishing:

- [ ] All three files are present (`.dmg`, `.deb`, `SHA256SUMS.txt`).
- [ ] An earlier install is offered the update.
- [ ] About shows 0.4.5.
- [ ] In Features, a story moved to a release shows there within a second with a "saved here" chip. After Push now, it shows "pushed" with its PR number.

Stand-in evidence before release: the built-app e2e planning tests (`tests/e2e/planning.spec.js`, FR9.1 and FR9.2) passed against the built app (see `construction/build-and-test/test-results.md`, run 3).
