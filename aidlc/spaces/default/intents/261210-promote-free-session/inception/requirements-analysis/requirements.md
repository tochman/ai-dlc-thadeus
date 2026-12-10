# Requirements: US-1506 Promote a free session, and show the free share

## Intent analysis

A free flight task sometimes turns out to need structure. The developer wants to hand it to AI-DLC or Spec Kit without starting over: the session's files and commits go along as context, and the session later shows where it went. Besides that, the developer wants to see how much of the project's AI work happens outside the frameworks. That view informs; it never warns. Source: `docs/features/epic-15-free-flight.md` US-1506 [desc], answers [Q1]–[Q4].

## Functional requirements

**FR1 Promote a session**
- FR1.1 Each free session offers a promote action in its detail and on its row in the list [Q4].
- FR1.2 Promoting to AI-DLC fills the agent tab with an `/aidlc` request holding the session title (editable before it is placed), up to 20 changed paths and up to 10 commits (short hash and subject). The request is not sent. Pass: the tab holds the text, nothing is submitted.
- FR1.3 Promoting to Spec Kit fills the agent tab with the harness's `/speckit-specify` command (via `speckitCommand`) and the same context, not sent.
- FR1.4 Every title, path and commit subject is cleaned and quoted as in US-0512 (`oneLine`, `quoted`). Pass: a title with a newline, quote or control character ends up as one safe quoted line.
- FR1.5 More than 20 paths or 10 commits: the first 20 / 10 are kept and the request says how many were left out.
- FR1.6 When the agent tab cannot take the text (no agent, or it is working), the action is disabled and its tooltip says why (`useAgentAvailability`).

**FR2 Which framework is offered**
- FR2.1 Only installed frameworks are offered (`foundFrameworks`). With none installed, the promote action is not shown.
- FR2.2 With both installed, both are offered, and the project's framework comes first: the choice kept in `.thadeus/project.json` (US-1408), else the framework with the most recent intent or feature.

**FR3 Mark the session as promoted**
- FR3.1 After the request is sent, the first new intent (AI-DLC) or feature (Spec Kit) that appears in the project within 2 hours marks the session "Promoted to <name>" [Q2].
- FR3.2 The mark links to that intent or feature and opens it.
- FR3.3 The mark lasts across restarts.
- FR3.4 When nothing appears within 2 hours, or the app quits before it does, the session stays unchanged.
- FR3.5 New Spec Kit features are noticed even when the project's framework is AI-DLC (today `specs/` is only watched for Spec Kit projects).

**FR4 Free share per week**
- FR4.1 The Free flight view shows, above the session list, the free share of agent time and of cost per ISO week: free turns over all turns, from the journal [Q1].
- FR4.2 Agent time is the working time of turns, as the waterfall counts it (permission waits left out). Cost comes from the token readings.
- FR4.3 With less than a week of journal data, it shows the days it has and says so.
- FR4.4 It uses neutral wording and colours: no warning, threshold or alert.
- FR4.5 With no journal data, it says there is nothing to show yet.

**FR5 List look**
- FR5.1 The Free flight list's row shape, colours, spacing and elbow framing are compared with the intents list, and only what differs is fixed [Q3].

**FR6 Texts**
- FR6.1 Every user-facing text goes through `t()` with keys in `sv.json` and `en.json`, in the LCARS look.

## Non-functional requirements

- NFR1 The request holds no prompt or message text from the journal, only title, paths and commit subjects (the journal's privacy rule from US-1501).
- NFR2 The free share for 90 days of journal data is computed without blocking the view; it shows within 1 second on the developer's machine.
- NFR3 New code keeps the 80% line coverage floor; tests first (TDD).
- NFR4 Promotion records stay inside `.thadeus/` and are committed with it.

## Constraints

- Electron app, React renderer, the existing LCARS components; no new colours or one-off styles.
- Reuse: `agent.terminal.type(…, { submit: false })`, `quoted.js`, `speckitCommands.js`, `freeSessions.js`, `classifyTurns`, `isoWeek`.
- Released in v0.4.6, with the other EPIC-15 stories.

## Assumptions

- 2 hours is the time limit for FR3.1, the example in the answer to Q2 [Q2] [assumption].
- The promotion record lives in its own file under `.thadeus/` rather than changing `sessions.json`, which takes titles only [assumption].
- "Insights" in the story means the free-share display; the answer to Q1 places it in Free flight [Q1].

## Out of scope

- Tying the new intent to the exact agent tab (answer Q2 B).
- Moving token cost from the session to the new intent.
- Warnings or targets for the free share.
- A shared row component for both lists (answer Q3 C).

## Open questions

None.
