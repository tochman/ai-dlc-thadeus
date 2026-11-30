# Deployment Strategy: US-0511, US-0512

**Collaborator:** aidlc-pipeline-deploy-agent

## Strategy

Desktop release through GitHub Releases, as `team.md` sets it. Both stories ship in **v0.3.35**.

## Order

1. US-0511 (#187) and US-0512 (#188) are squash-merged into `release/v0.3.35` (done).
2. The release pull request bumps `package.json` to 0.3.35 and adds the "Released in v0.3.35" markers.
3. Gates: the `.dmg` hand check, green CI on the release pull request, the merge into `main`, then the tag `v0.3.35`.
4. Smoke test after publishing: the three files are present, an earlier install is offered the update, About shows 0.3.35, and Go back here and Fix this open in the installed app.
