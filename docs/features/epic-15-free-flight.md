# EPIC-15: Free flight — see agent work done outside the framework, in every project

> Epic file — for an overview of all epics see [FEATURES.md](../FEATURES.md).

---

> Asked for 2026-11-23 in GitHub issues #107 to #112. Free flight makes agent work visible when it runs without a framework. It is **not** a third framework next to AI-DLC and Spec Kit (US-1401): it is a layer that is always on, in every project, because even in a project that follows AI-DLC or Spec Kit we often ask the agent for small tasks outside the framework. Its base is a journal of every agent session, built from the activity the dialog hooks already report. No prompt text, tool input or agent message is ever written to it.
>
> Planned 2026-11-24 as its own minor release, v0.4.0 (journal, turn kinds and the view), followed by v0.4.5 (transcript backfill, the bridge visuals and promotion; planned as v0.4.1, moved to v0.4.2 on 2026-12-04 when the US-0077 fix took v0.4.1, and to v0.4.5 on 2026-12-05 when the performance fixes took v0.4.2), as the project rule asks for a large addition.

**Stories:** US-1501–US-1510

**Status (2026-12-14):** ✅ US-1501, US-1502 and US-1503 released in v0.4.0. ✅ US-1504 released in v0.4.5. ✅ US-1505 released in v0.4.6. ✅ US-1506 released in v0.4.6. ✅ US-1507 released in v0.4.2. ✅ US-1508 released in v0.4.3. ✅ US-1509 released in v0.4.5. ✅ US-1510 released in v0.4.7.

---

**Done for every story here:** "in the LCARS look" means the view uses the existing LCARS components and palette variables, with no new colours or one-off styles. "Through `t()` in Swedish and English" means every user-facing text has a key in both `sv.json` and `en.json`, checked by `tests/main/i18nKeys.test.js`.

## User Stories

**US-1501: A journal of every agent session, in every project** ✅ Released in v0.4.0
- As a **developer**, in order to **see what my agents did even when I did not use the project's framework**, I would like **THADEUS to keep a journal of every agent session in the project, whatever framework the project follows**.
- **Epic:** EPIC-15
- **Priority:** High
- **Complexity:** Large
- **Source:** GitHub issue [#107](https://github.com/tochman/ai-dlc-thadeus/issues/107)
- **Background:** The hooks already report a harness neutral activity stream (`src/main/agentAdapters.js`, `src/shared/agentActivity.js`), but it lives in memory and is gone when a session ends.
- **Acceptance Criteria:**
  - [x] **Given** a project that follows AI-DLC, Spec Kit or neither, **when** a session runs in the app's agent tab, **then** `.thadeus/journal/<harness>-<sessionId>.jsonl` receives its events, one per line, with only the fields `agentActivity.js` already copies, plus turn numbers, the prompt's leading slash command, and `HEAD`, branch and dirty state at each turn's start and end.
  - [x] **Given** a prompt `/speckit-plan add login`, **then** the prompt line has `"command":"/speckit-plan"`, and `add login` appears nowhere in the journal. **Given** no leading slash command, **then** there is no `command` field.
  - [x] **Given** a turn during which a commit was made, **then** the turn's start and end lines carry different `HEAD` values.
  - [x] **Given** the app quits during a session, **then** the journal is complete up to the last batch, and the next start does not corrupt it.
  - [x] **Given** Share the journal is off (the default), **then** `.thadeus/journal/` is ignored by git; turning it on shows the `.gitignore` change in a preview first.
  - [x] Retention (90 days by default) and the 5 MB cap per session work, tested in `tests/main/journal.test.js` with a fake clock.
  - [x] A test feeds every fixture in `tests/fixtures/agent-events/` through the journal and asserts that no prompt text, tool input or message text is written.
- **Notes:** Sessions run outside the app are rebuilt from transcripts in US-1504.
- **Dependencies:** US-0030, US-0214

**US-1502: Tell framework turns from free turns in every session** ✅ Released in v0.4.0
- As a **developer**, in order to **see my free tasks without seeing framework work twice**, I would like **each turn of an agent session to be marked as AI-DLC, Spec Kit or free flight, and linked to its intent or feature when it belongs to one**.
- **Epic:** EPIC-15
- **Priority:** High
- **Complexity:** Medium
- **Source:** GitHub issue [#108](https://github.com/tochman/ai-dlc-thadeus/issues/108)
- **Acceptance Criteria:**
  - [x] A spike confirms whether the `Session` field AI-DLC writes in `HUMAN_TURN` and `HOST_TURN` equals the hooks' `session_id`, and its result is written here before the build.
  - [x] **Given** three `/aidlc` turns followed by two free prompts, **then** the first three are `aidlc` with the right intent and the last two are `free`.
  - [x] **Given** a `/speckit-plan` turn in a project that follows AI-DLC, **then** it is `speckit`, with the active feature as its reference.
  - [x] **Given** an opencode session whose ids never appear in the AI-DLC log, but whose turn grew this machine's shard, **then** the turn is `aidlc`.
  - [x] **Given** a turn that answered an AI-DLC question without a new prompt command, **then** it keeps the previous turn's kind.
  - [x] `classifyTurns` is a pure module in `src/shared/turnKind.js`; each rule has its own test, and the tooltip names the deciding rule in Swedish and English.
- **Spike result (2026-12-04):** Yes for Claude Code: the `Session` in `HUMAN_TURN` and `HOST_TURN` is the Claude session id, the same `session_id` the hooks send (checked against the transcript files). For opencode it is the opencode id (`ses_…`) when AI-DLC's opencode plugin wrote the entry, but many opencode sessions never appear in the log, so the shard-growth rule is still needed.
- **Dependencies:** US-1501, US-1401

**US-1503: The Free flight view: free sessions with files, commits and cost** ✅ Released in v0.4.0
- As a **developer**, in order to **see and follow the tasks I gave my agents outside the framework**, I would like **a Free flight view in every project, listing those sessions with what they touched, what they committed and what they cost**.
- **Epic:** EPIC-15
- **Priority:** High
- **Complexity:** Large
- **Source:** GitHub issue [#109](https://github.com/tochman/ai-dlc-thadeus/issues/109)
- **Acceptance Criteria:**
  - [x] **Given** a project that follows AI-DLC, **when** I ask the agent for a task without `/aidlc`, **then** a Free flight session shows with that turn, while the `/aidlc` turns of the same session link to their intent and are not counted as free.
  - [x] **Given** a folder with no framework, **then** it opens with the shared shell and Free flight, and the setup choice (US-1406) offers Neither, just free flight.
  - [x] **Given** a free session that edited three files and made one commit, **then** its detail lists the files (opening in the editor) and the commit, linked to its pull request when there is one.
  - [x] **Given** recorded token readings, **then** a session's cost counts only its free turns, and every free session plus every intent and Spec Kit feature adds up to the project total.
  - [x] **When** I rename a session, **then** the new title shows after a restart. A running session updates live.
  - [x] Renderer tests in Swedish, a Playwright check that a plain folder opens, every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1501, US-1502, US-1401, US-1406, US-1409

**US-1504: Rebuild free sessions from agent transcripts** ✅ Released in v0.4.5
- As a **developer**, in order to **see free agent work I did outside the app or before free flight existed**, I would like **THADEUS to rebuild journal entries from the agent's own session transcripts for this project**.
- **Epic:** EPIC-15
- **Priority:** Medium
- **Complexity:** Medium
- **Source:** GitHub issue [#110](https://github.com/tochman/ai-dlc-thadeus/issues/110)
- **Acceptance Criteria:**
  - [x] **Given** a Claude Code transcript of a session run outside the app, **then** the rebuilt journal holds the same turns, tool calls and subagents, and no prompt or message text.
  - [x] **Given** a session already journaled by the hooks, **then** it is not rebuilt. **Given** a transcript that grew after it was rebuilt, **then** the next pass rebuilds it and the view updates.
  - [x] **Given** a transcript outside this project's folder, **then** it is never read (as US-0215 NFR1 requires).
  - [x] Rebuilt sessions are classified by US-1502 and show a "rebuilt" mark in the list and the detail.
  - [x] An opencode spike is done and its result written here; without usable history, opencode sessions outside the app show as not available, with the reason.
  - [x] Tests in `tests/main/journalBackfill.test.js` with transcript fixtures. Every text through `t()` in Swedish and English.
- **Done (2026-12-08, ultra-express workflow `261128-rebuild-free-sessions`, branch `feat/US-1504`):** `src/main/journalBackfill.js` rebuilds missing sessions on project open and whenever a transcript is added or grows, replaces a rebuilt journal only after a clean read, and keeps the last good one with an error otherwise. opencode sessions are rebuilt too (on the existing 10 s timer); other tools show as not available. 4,215 tests pass, 95.68% line coverage. Known limits: rebuilt sessions show no commits or changed files (transcripts hold no git state); a rebuild error shows only when an earlier good journal exists; opencode subagents are tested on fixtures only.
- **Spike result (2026-12-08):** Usable for opencode. Its database (`opencode.db`, read only) keeps every session started in the project, also those run outside the app: `session_message` rows of type `user` start a turn (the text gives the leading slash command), `idle` ends it, and an `assistant` row's `content` holds each tool call as `{type: 'tool', id, name}` (the `part` table is empty in opencode 2). A subagent is its own session with `parent_id` set to the main session. This machine had 2 sessions, 5 turns and 66 content entries with tool calls, and no subagent session, so subagents follow the schema and are not yet seen on real data. opencode sessions are rebuilt the same way as Claude Code's; a session that the app's plugin already journaled is skipped.
- **Dependencies:** US-1501, US-1502, US-1503, US-0215

**US-1505: Journal spans, so the waterfall, graph and replay work for free sessions** ✅ Released in v0.4.6
- As a **developer**, in order to **see a free flight session with the same waterfall and replay as an intent**, I would like **the journal to produce the same spans as the AI-DLC log, so every bridge view works on both**.
- **Epic:** EPIC-15
- **Priority:** Medium
- **Complexity:** Large
- **Source:** GitHub issue [#111](https://github.com/tochman/ai-dlc-thadeus/issues/111)
- **Acceptance Criteria:**
  - [x] **Given** a journal fixture with two turns, one subagent and a permission wait, **then** `buildJournalSpans` returns exactly the fixture's expected spans (new kinds `turn`, `tool` and `wait-permission`).
  - [x] **Given** a free session, **then** its waterfall shows turns, agents and tools on one axis, with permission waits marked, and the readout gives agent and waiting time.
  - [x] **Given** 300 consecutive `Read` calls in one turn, each shorter than 500 ms, **then** the waterfall shows them as one merged bar with a count. A call of another tool, or one that takes longer, starts a new bar.
  - [x] **Given** a session with subagents, **then** a graph shows them and adds a subagent while the session is still running; sessions without subagents show no graph.
  - [x] **Given** a session that is still running, **then** its last turn shows as an open span that grows, as an open stage does in an intent.
  - [x] **Given** a free session, **then** Replay plays it, with commits on the scrubber.
  - [x] Tests extend `tests/main/spans.test.js`. Every text through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1501, US-1502, US-1503, US-0304, US-0305, US-0306, US-0308

**US-1506: Promote a free session to an intent or a feature, and show the free share** ✅ Released in v0.4.6
- As a **developer**, in order to **give a free task the structure it turned out to need, without starting over**, I would like **to promote a free flight session to an AI-DLC intent or a Spec Kit feature, with its files and commits handed over as context, and to see how much of the project's AI work is free**.
- **Epic:** EPIC-15
- **Priority:** Medium
- **Complexity:** Medium
- **Source:** GitHub issue [#112](https://github.com/tochman/ai-dlc-thadeus/issues/112)
- **Acceptance Criteria:**
  - [x] **Given** a free session with files and commits, **when** I promote it to AI-DLC, **then** the agent tab holds the request with the title I edited, up to 20 paths and up to 10 commits, safely quoted (cleaned as in US-0512) and not submitted. Spec Kit gets `/speckit-specify` with the same context.
  - [x] **Given** a project with both frameworks installed, **then** both are offered, the one the project uses (its framework choice kept in the repository by US-1408, or the one with the most recent intent or feature) first.
  - [x] **Given** the first intent or feature created in that agent tab after the request is submitted, **then** the session shows as "Promoted to …", with a link. **Given** none appears, the session stays as it was.
  - [x] **Given** a week of journal data, **then** Insights shows the free share of agent time and of cost per week: the free turns' time and cost over all turns' time and cost. It informs and never warns. **Given** less than a week of data, **then** it shows the days it has and says so.
  - [x] **Given** the Free flight view, **then** the list is an LCARS list built like the intents list: the same row shape, colours, spacing and elbow framing, so free sessions and intents look like one family.
  - [x] Every text through `t()` in Swedish and English, in the LCARS look.
- **Added 2026-12-05:** the person asked that the list follow the design of the intents list.
- **Done (2026-12-10, ultra-express workflow `261210-promote-free-session`, branch `feat/US-1506`):** a promote menu on each Free flight row and in the detail fills the agent tab with `/aidlc` or `/speckit-specify`, the edited title, up to 20 paths and 10 commits, unsent; the first new intent or feature within 2 hours marks the session "Promoted to …" (`.thadeus/promotions.json`). The free share per week sits above the Free flight list (the person chose that place over Insights). 4,422 tests pass, 95.8% line coverage. Known limits: the very first free share load on a machine takes about 1.7 s on a large journal (0.05 s after that, accepted); Spec Kit requests are capped at 1,000 characters; the UI is not yet checked by hand in the built app.
- **Dependencies:** US-1503, US-0512, US-1303

**US-1507: A Free flight list that stays in its view and tells sessions apart** ✅ Released in v0.4.2
- As a **developer**, in order to **find a free session quickly and keep my terminal usable**, I would like **the Free flight list to stay inside its view, show each session once with what sets it apart, and use the row's width**.
- **Epic:** EPIC-15
- **Priority:** High
- **Complexity:** Small
- **Source:** the person's screenshot, 2026-12-05 (the `npm run perf` test project)
- **Acceptance Criteria:**
  - [ ] **Given** more sessions than fit, **when** the Free flight view is open, **then** the list scrolls inside the view and never draws over the terminal or the Quick commands bar.
  - [x] **Given** a session on a branch, **then** the branch shows once in the row, not in both the title and a tag.
  - [x] **Given** a row, **then** its title and details use the row's width from the left, with no large empty space before them.
  - [x] **Given** two sessions that start in the same minute on the same branch, **then** each row shows something that tells them apart (its saved title, or its first changed file and its turn count), and the sessions stay sorted newest first.
  - [x] **Given** a session with no cost, **then** the row shows no bare "-" tag: it shows "–" with the same tooltip as the intents list (decided 2026-12-05).
  - [x] **Given** the Free flight view, **then** the list is an LCARS list built like the intents list: session rows in the left drawer with the same row shape, colours and elbow, and the chosen session's details beside it.
  - [x] **Given** a session with any AI-DLC or Spec Kit turn, **then** it is not listed in Free flight at all; only sessions with no framework work show, and the project total counts only those.
  - [x] Every text through `t()` in Swedish and English, in the LCARS look.
- **Added 2026-12-05:** the person asked that the list follow the design of the intents list, and that AI-DLC sessions never show in Free flight (a session with one turn not marked as AI-DLC was listed whole).
- **Dependencies:** US-1503

**US-1508: Label every AI-DLC turn as AI-DLC, so no framework work counts as free** ✅ Released in v0.4.3
- As a **developer**, in order to **trust that Free flight and the free share show only work done outside the framework**, I would like **every turn of an AI-DLC or Spec Kit run to be labelled as framework work, including my plain replies and the turns before the work is created or after it finishes**.
- **Epic:** EPIC-15
- **Priority:** High
- **Complexity:** Small
- **Source:** found in US-1507 (2026-12-05). US-1507 hides every session with a framework turn, but the labels inside a session are still loose: `src/shared/turnKind.js` marks a turn as AI-DLC only when it starts with `/aidlc`, grows the active work's audit file, or answers a question asked just before. The audit rule never fires, because `turnContext` in `src/main/ipc.js` (~746) passes no `auditTurns`; a plain reply ("go", "approve") counts as free; and turns before the work exists or after it finishes have no audit file to check.
- **Acceptance Criteria:**
  - [x] **Given** a turn in whose time window the audit file records a human turn, **then** it is labelled AI-DLC: `turnContext` passes the audit's human turns to the classifier.
  - [x] **Given** a plain reply in a session where `/aidlc` or a Spec Kit command ran, **then** it is labelled with that framework, not free.
  - [x] **Given** a turn after the work finished in a session that ran `/aidlc`, **then** it is labelled AI-DLC.
  - [x] **Given** a session with no framework command and no audit turns, **then** its turns stay free.
  - [x] Tests in `tests/main/turnKind.test.js` and `tests/main/freeSessions.test.js` for each case.
- **Dependencies:** US-1502, US-1507

**US-1509: A deep overhaul of the Free flight view, in line with the app's design** ✅ Released in v0.4.5
- As a **developer using Free flight**, in order to **trust and use it like every other part of THADEUS**, I would like **the Free flight list and detail rebuilt from the ground up in the app's LCARS design, so they look and work like the intents list and the other views**.
- **Epic:** EPIC-15
- **Priority:** Highest
- **Complexity:** Large
- **Background:** Said by the person on 2026-12-06: "the free flight UI is a damn joke. we need to do a really deep overhaul and get this part of the app in line with the design … this is important and it must come across." US-1503 built the view and US-1507 patched the list, but Free flight still does not look or behave like the rest of the app. Patching rows, as US-0088 planned, is not enough: this is a deep overhaul of the whole view, not a fix. It replaces US-0088, which moved here.
- **Acceptance Criteria:**
  - [x] **Given** the Free flight view next to the intents list, **then** a person cannot tell them apart in design: the same LCARS elbow framing, arm and sub-block navigation, row shape, colours, type, spacing and states (hover, selected, empty, loading).
  - [x] **Given** a design pass before any code, **then** the new list and detail are shown to the person as rendered pictures of the real app, at full size and retina sharpness, and approved before they are built.
  - [x] **Given** many sessions, **when** the view is open, **then** the list scrolls inside the view, never draws over the terminal or the Quick commands bar, and every row uses its full width.
  - [x] **Given** two sessions that start in the same minute on the same branch, **then** each row tells them apart (its saved title, or its first changed file and its turn count), sorted newest first.
  - [x] **Given** a free session that edited files and made commits, **then** its detail shows what it did: the files (opening in the editor), the commits (linked to their pull request when there is one), its turns and its cost.
  - [x] **Given** recorded token readings, **then** a session's cost counts only its free turns, and all free sessions add up to the project total.
  - [x] Every text goes through `t()` in Swedish and English; no emojis or raw markdown in labels.
  - [x] Tests are written first for each behaviour; the existing suite stays green; the app is never opened visibly on the person's screen by tests or perf runs.
- **Notes:** Runs on the AI-DLC `express` plan (the person's choice), not quick-fix. Reference designs: the intents list and the other LCARS views (rule: ALWAYS follow the LCARS interface). Ask for a reference picture as soon as a design question is unclear, and build visual changes behind a switch until the rendered pictures are approved. Takes over the acceptance criteria of US-0088.
- **Dependencies:** US-1503, US-1507

**US-1510: Keep incidental activity out of Free flight** ✅ Released in v0.4.7
- As a **developer**, in order to **see useful work done outside AI-DLC and Spec Kit without noise from incidental agent activity**, I would like **Free flight to list meaningful work tied to a project feature, user story or task, including substantial code-related investigation even when it makes no file changes**.
- **Epic:** EPIC-15
- **Priority:** Medium
- **Complexity:** Medium
- **Source:** the person's clarification, 2026-12-14.
- **Acceptance Criteria:**
  - [x] **Given** a session contains any AI-DLC intent or Spec Kit feature turn, **then** the entire session is excluded from the Free flight list.
  - [x] **Given** work outside AI-DLC and Spec Kit is meaningfully related to a project feature, user story, task or code concern, **then** it appears in Free flight; substantial investigation qualifies even if no project file changes.
  - [x] **Given** activity is incidental or trivial and is not meaningful project work, **then** it does not appear in the Free flight list.
  - [x] Sessions hidden from Free flight remain in the existing minimal journal for Activity, cost and history; this story does not stop journal recording.
  - [x] The criteria used to distinguish meaningful project work from incidental activity are explicit, testable and do not require storing prompt text or tool input in the journal.
- **Notes:** The person chose to keep journal data for other views while hiding non-qualifying sessions from Free flight. The qualification signal and threshold remain to be designed; do not infer them from arbitrary agent activity. Decided at requirements (Q1 A, 2026-12-14): a session qualifies when it changed a project file or made a commit; investigation that changes nothing counts as incidental, so the "even if no project file changes" part of the second criterion was dropped.
- **Dependencies:** US-1501, US-1502, US-1503, US-1507, US-1508
