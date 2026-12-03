# Deployment Strategy: US-1307

- **Strategy:** the desktop app ships as one whole tagged release. There is no blue/green, no canary and no staging. Users get the update through the in-app updater.
- **Release:** US-1307 goes into v0.3.40 with US-0059, US-0060, US-0424, US-0308 and US-0073 (`docs/releases/0.3.40.md`).
- **Gates, in order:**
  1. Green `verify` on the story pull request.
  2. Squash-merge into `main`.
  3. Later: the release pull request, the hand check of the `.dmg`, the merge and the tag.
- **Feature flag:** the project setting "Show figures per person" (`teamPerPerson`). It is off by default, so the Person grouping stays hidden until a project turns it on (FR2). Nothing else needs a flag: the Group by pills and the Good patterns panel only read data the app already loads, and nothing is written (FR4).
- **After the release:** run the manual smoke test from `team.md`: all three files are present, an earlier install is offered the update, and About shows the new version. Then:
  - Open Velocity, switch between Team, Machine and Me, and check that the totals match.
  - Turn the setting on in Project settings and check that Person appears.
  - Check that Good patterns shows "not enough data yet" in a project with fewer than 3 finished intents.

  So far the view has only been checked in jsdom.
