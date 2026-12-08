# Requirements: US-1307 Insights for a team

## Intent analysis

A team lead wants the insights from US-1301 to US-1306 broken down by person and by machine, as coaching, not surveillance. Source: the story in `docs/features/epic-13-insights.md` [desc]. Scope: ultra-express [scope]. It ships in v0.3.40, the release now being built (person, 2026-12-03). Two decisions came from the person: the per-person view is a project opt-in [Q1], and every figure is computed locally from git and the audit shards [Q2].

## Functional requirements

- **FR1 Group by.** The Velocity view's insight sections (rework, savings, cost per story, AI share) get a "Group by" choice: Team (default), Machine, Person.
  - FR1.1 Machine groups by audit shard host (`shardName`), the same names US-0209 shows.
  - FR1.2 Person groups by git author of the merged pull request that delivered the story; an intent with no merged pull request goes under "not merged yet".
  - FR1.3 Each group shows the same figures as the team total: rework cost and share, cost per story, AI share, and the number of savings hints.
- **FR2 Opt-in.** A project setting "Show figures per person" (off by default) lives in Project settings. While it is off, Person is not offered, except "Me".
  - FR2.1 "Me" is always offered: the figures of this clone's `git config user.email`, so each person sees their own.
  - FR2.2 Machine is always offered; a machine name is not a person.
- **FR3 Good patterns.** A "Good patterns" panel lists the practices of the intents with the lowest rework and cost per story: models used, plan (scope) used, rule pack on or off. It names practices with their counts and never names or ranks a person.
- **FR4 Computed locally.** Nothing new is written in `aidlc/`, committed or sent; the grouping is computed on read from data the app already reads.
- **FR5 Text and look.** All text through `t()` in sv and en; LCARS look (pills for the group choice, blocks for figures).

## Non-functional requirements

- **NFR1 Quality.** TDD, coverage stays at or above 80%, ESLint and Prettier clean.

## Constraints

- No new dependency; reuse `shardName`, `mergedPrLog`, the rework, savings, story cost and AI share functions.
- The per-person grouping needs git authors in `mergedPrLog`'s output; that is the only change to git reading.

## Assumptions

- A1 [assumption] The person behind an intent is the author of its story's merged pull request (squash-merge keeps the author). Several authors on one story split nothing: the pull request's author takes it all.
- A2 [assumption] A person is keyed by e-mail and shown by name; the same person on two e-mails shows twice. A mapping comes later if it is asked for.
- A3 [assumption] "Lowest" in FR3 means the lowest third of finished intents by rework share and by cost per story; with fewer than three finished intents the panel says there is not enough data yet.
- A4 [assumption] The group choice is remembered per project in the renderer only, like the other view filters.

## Out of scope

- Sharing figures between machines, a server, or a leaderboard.
- Per-person figures in the intent detail.

## Open questions

None.
