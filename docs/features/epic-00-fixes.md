# EPIC-00: Fixes — things that work, but not well enough

> Epic file — for an overview of all epics see [FEATURES.md](../FEATURES.md).

---

> Small fixes the person reports while using the app: something looks off, behaves wrongly or is missing a detail. Each fix becomes a story here, so nothing reported in passing gets lost. A fix that grows into a feature moves to its topic's epic. A fix for a fault that shipped in a release names that release with a `- **Fault in:** vX.Y.Z` line, so the Velocity view counts it as a failed release (US-1304); a fix story without the line is not counted.

**Stories:** US-0001, US-0002, US-0003, US-0004, US-0005, US-0006, US-0007, US-0008, US-0009, US-0010, US-0011, US-0012, US-0013, US-0014, US-0015, US-0016, US-0017, US-0018, US-0019, US-0020, US-0021, US-0022, US-0023, US-0024, US-0025, US-0026, US-0027, US-0028, US-0029, US-0030, US-0031, US-0032, US-0033, US-0034, US-0035, US-0036, US-0037, US-0038, US-0039, US-0040, US-0041, US-0042, US-0043, US-0044, US-0045, US-0046, US-0047, US-0048, US-0049, US-0050, US-0051, US-0052, US-0053, US-0054, US-0055, US-0056, US-0057, US-0058, US-0059, US-0060, US-0061, US-0062, US-0063, US-0064, US-0065, US-0066, US-0067, US-0068, US-0069, US-0070, US-0071, US-0072, US-0073, US-0074, US-0075, US-0076, US-0077, US-0079, US-0084, US-0085, US-0086, US-0087, US-0088, US-0089, US-0090, US-0091, US-0096, US-0097

**Status (2026-12-26):** ✅ US-0001–US-0020 released (v0.2.3–v0.2.6). ✅ US-0021–US-0023 released in v0.2.7. ✅ US-0024 released in v0.2.8. ✅ US-0025 released in v0.2.9. ✅ US-0026 released in v0.2.9. ✅ US-0027 released in v0.2.9. ✅ US-0028 released in v0.2.10. ✅ US-0029 released in v0.2.10. ✅ US-0030 released in v0.2.10. ✅ US-0031 released in v0.2.10. ✅ US-0032 released in v0.2.11. ✅ US-0033 released in v0.2.11. ✅ US-0034 released in v0.2.12. ✅ US-0035 and US-0036 released in v0.2.13. ✅ US-0037, US-0038, US-0039, US-0040, US-0041 and US-0042 released in v0.2.14. ✅ US-0043 released in v0.2.15. ✅ US-0044 released in v0.2.15. ✅ US-0045 released in v0.2.15. ✅ US-0046 released in v0.2.15. ✅ US-0047 released in v0.3.0. ✅ US-0048 released in v0.3.0. ✅ US-0049 released in v0.3.0. ✅ US-0050, US-0051, US-0052, US-0053 and US-0054 released in v0.3.1. ✅ US-0055 released in v0.3.2. ✅ US-0056 released in v0.3.2. ✅ US-0057 released in v0.3.38. ✅ US-0058 released in v0.3.32. ✅ US-0059 released in v0.3.40. ✅ US-0060 released in v0.3.40. ✅ US-0061 released in v0.3.33 (first tagged v0.3.4). ✅ US-0062 released in v0.3.38. ✅ US-0063 released in v0.3.34. ✅ US-0064 released in v0.3.35. ✅ US-0065 released in v0.3.35. ✅ US-0066 released in v0.3.35. ✅ US-0067 released in v0.3.36. ✅ US-0068 released in v0.3.36. ✅ US-0069 released in v0.3.36. ✅ US-0070 released in v0.3.36. ✅ US-0071 released in v0.3.38 (tagged v0.3.37, not published). ✅ US-0072 released in v0.3.38. ✅ US-0073 released in v0.3.40. 📋 US-0074 planned. ✅ US-0075 and US-0076 released in v0.4.0. ✅ US-0077 and US-0079 released in v0.4.1. ✅ US-0080, US-0081, US-0082, US-0083, US-0084, US-0085 and US-0086 released in v0.4.2 · ✅ US-0087 and US-0090 released in v0.4.3 · ➡️ US-0088 moved to US-1509. ✅ US-0089 released in v0.4.6. ✅ US-0091 released in v0.4.4. ✅ US-0092 released in v0.4.6. ✅ US-0093 released in v0.4.6. ✅ US-0094 released in v0.4.6. ✅ US-0095 released in v0.4.7. ✅ US-0096 released in v0.4.8. ✅ US-0097 done. ✅ US-0098, US-0099 and US-0100 released in v0.4.9. ✅ US-9901 done, not reproducible. ✅ US-9902 released in v0.4.10. ✅ US-9903 released in v0.4.11. Each story names its release.

---

## User Stories

**US-0001: An epic only shows Done when all its stories are done** ✅ Released in v0.2.3 (intent `261114-intent-0-2-3-release`)
- As a **developer reading the Features view**, in order to **trust the badges**, I would like to **see an epic as Done only when every story in it is done**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-14: "the features show done badge even with still planned stories in them". The overview took the first status marker in the epic's FEATURES.md row.
- **Acceptance Criteria:**
  - [x] Given a row with ✅ and 📋 (or 🚧) stories, the badge says In progress.
  - [x] Given only ✅ stories, it says Done; only 📋, Planned; no marker, no badge.
- **Notes:** `epicStatusOf()` in `src/main/parsers/features.js`, tests in `tests/main/features.test.js`.
- **Dependencies:** EPIC-06

**US-0002: A working agent tab lines up with the blocks and bar around it** ✅ Released in v0.2.3 (intent `261114-intent-0-2-3-release`)
- As a **developer who wants a pixel-perfect console**, in order to **not see edges jump while the agent works**, I would like to **have the busy agent tab keep the same edges as the SHELL block under it and the bar beside it**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Reported 2026-11-14 with screenshots. The breathing glow drew a 1px ring outside the tab, so while WORKING it looked 1px left of SHELL and 1px above the bar.
- **Acceptance Criteria:**
  - [x] Given an agent tab in WORKING, its glow ring is drawn inside the block. Its left edge matches the SHELL block's and its top matches the bar's.
  - [x] The same holds with Animationer set to Dämpad or Av.
- **Notes:** `lcars-breathe` and `.is-breathing` in `src/renderer/theme.css`, test in `tests/main/theme.test.js`.
- **Dependencies:** US-0402

**US-0003: The story lifecycle rule follows the app into every project and every harness** ✅ Released in v0.2.3 (intent `261114-intent-0-2-3-release`)
- As a **developer using feature docs in any project**, in order to **have every AI tool keep the stories current while the work runs**, I would like to **have the app save the full lifecycle rule in AI-DLC's memory when it sets up feature docs**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-14: these settings "must follow the app if we work with a FEATURES.md and epic files, and also be known by opencode and not just Claude". The rule only existed in this repo's own memory, and the app's setup request only said "updated when built and released".
- **Acceptance Criteria:**
  - [x] When the app sets up feature docs, the agent is asked to save a project rule, through AI-DLC's own rule mechanism, with these parts:
    - a new story goes into its epic right away;
    - 🚧 In progress when work on it starts;
    - ✅ Done when it is built and approved;
    - "for vX.Y.Z" once the release is known, and "Released in vX.Y.Z" at the tag.
  - [x] The rule lands in the project's AI-DLC memory, which Claude Code, opencode and the other harnesses all load. Swedish and English.
- **Notes:** `features.prompt.rule` in the locales, test in `tests/renderer/featureDocsPrompt.test.jsx`.
- **Dependencies:** US-0601

**US-0004: An answer in the popup reaches the agent once, so no question is answered twice** ✅ Released in v0.2.3 (intent `261114-intent-0-2-3-release`)
- As a **developer answering AI-DLC's questions from the popup**, in order to **not answer the same question twice**, I would like to **have my answer in the popup reach the agent's question picker, and the popup close as soon as the agent has it**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-11-14: "the popups are NOT sending to Claude. I have to answer the same question twice." The popup sends the option's digit to the agent tab (US-0505). The digit misses when:
  - the picker shows several questions at once;
  - the options logged in the audit (`DECISION_RECORDED`) are worded or ordered differently from the picker's;
  - the agent tab has moved on to its "type something" field.

  The popup only closes on `QUESTION_ANSWERED`, so after a miss it stays open and the person answers again in the terminal.
- **Acceptance Criteria:**
  - [x] Given a question waiting in Claude Code's picker, when the person picks an option in the popup, then the picker receives that option, the agent records it, and the popup closes. It is not shown again.
  - [x] Given a picker with several questions, the popup sends one answer per question, or, when it cannot, offers only "Svara i Claude". (It offers only the terminal.)
  - [x] Given logged options that don't match the picker, the popup sends no digits. It offers "Svara i Claude" and says why in one sentence.
  - [x] After a send, the popup shows "Skickat". If no `QUESTION_ANSWERED` follows within 10 s, it says once that the answer may not have arrived, instead of asking again.
  - [x] With two harness tabs side by side (US-0803), the answer goes to the tab whose agent asked.
- **Notes:** The popup now reads the agent tab's screen and sends the picker's own key only when the picker shows exactly the logged options (`readPicker()` / `resolveAnswer()` in `src/renderer/picker.js`, `screenLines()` in `src/renderer/TerminalPanel.jsx`, `answer()` in `src/renderer/TerminalContext.jsx`). An own answer goes through the picker's "Type something" choice. Tests: `tests/renderer/picker.test.jsx`, `tests/renderer/TerminalPanel.test.jsx`, `tests/renderer/QuestionPopup.test.jsx`. The picker layout in the tests was written by hand; a check against Claude Code's real picker is still due. Part of the cause can sit in how AI-DLC logs a question (a summary of a batch instead of one row per question). That also belongs in an AI-DLC framework report. Followed up in US-0006, which rebuilt the tests on the real picker layout and fixed why answers still missed.
- **Dependencies:** US-0505, US-0803

**US-0005: Resume waits while the work is already running** ✅ Released in v0.2.3 (intent `261114-intent-0-2-3-release`)
- As a **developer whose agent is working on an intent**, in order to **not type `/aidlc` into a conversation that already runs it**, I would like to **have the Resume button under the intent and in the intent list stay disabled while the work is running**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-14: "the Resume button under the intent and in the list is still active even if the intent is being actively worked on". The button only checked the last-used agent tab for "Arbetar". An agent that is idle while it waits at a question or gate counted as free, and so did another agent tab that was working.
- **Acceptance Criteria:**
  - [x] Given any agent tab in WORKING, both Resume buttons are disabled and say why.
  - [x] Given an agent waiting on a question or gate asked since the app started, with an agent tab still running, both buttons are disabled and say "{harness} väntar på ditt svar — svara i terminalen först".
  - [x] Given the question is answered or the agent tab has exited, the button is enabled again. A question left open since before the app started does not block it.
- **Notes:** `asking()` in `src/renderer/TerminalContext.jsx` (fed from the waiting questions in `App.jsx`), `workingReason()` in `src/renderer/ResumeButton.jsx`, test in `tests/renderer/ResumeButton.test.jsx`.
- **Dependencies:** US-0501, US-0505, US-0803

**US-0006: Popup answers reach Claude Code's real picker** ✅ Released in v0.2.4 (intent `261114-custom-plans`)
- As a **developer answering AI-DLC's questions from the popup**, in order to **answer once and move on**, I would like to **have the popup's answer actually land in Claude Code's question picker**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-11-14 after v0.2.3: "the us-0004 is NOT working. We can not update AIDLC answers or Claude answers." US-0004's notes say the picker layout in its tests was written by hand, and the check against Claude Code's real picker was still due.
- **Acceptance Criteria:**
  - [x] The cause is found in a real Claude Code session, and the picker text that session shows is captured as a test fixture. (Decided 2026-11-14: no live capture. The fixtures are transcribed from the person's screenshot of the real picker.)
  - [x] Given a waiting AI-DLC question and the same question in Claude Code's picker, when the person picks an option in the popup, then the picker receives it, AI-DLC records `QUESTION_ANSWERED`, and the popup closes.
  - [x] Given a picker with several questions, the popup answers each, or offers only "Svara i Claude" and says why. (It offers only the terminal: a batch's logged labels differ from the picker's own.)
  - [x] A test built on the captured picker text fails before the fix and passes after it.
- **Notes:** Two causes.
  - **Options that could never match.** Main read `Options` as a comma list only, so pipe lists, batch summaries (`Q1: … / …; Q2: …`) and labels with a description in parentheses never matched a picker label. Engine asks (`QUESTION_ASKED`: plan approval, scope confirmation) were not shown at all, and an answer could close the wrong question.
  - **A picker on screen that the popup did not see.** The popup read the scrolled viewport, not the live screen, so a picker taller than the 10–14-row terminal panel was missed. It did not wait for the picker to be drawn after the audit row, and it did not know the `□` header chip.
  - **Where.** `parseOptions()` and `pendingQuestions()` in `src/main/questions.js`; `readPicker()`, `resolveAnswer()` and `waitForAnswer()` in `src/renderer/picker.js`; `screenLines()` in `src/renderer/TerminalPanel.jsx`; `answer()` in `src/renderer/TerminalContext.jsx`.
  - **Tests.** Fixtures in `tests/fixtures/picker/`. Tests in `tests/renderer/picker.test.jsx`, `tests/renderer/pickerSmoke.test.jsx` (a real xterm `Terminal`), `tests/renderer/QuestionPopup.test.jsx` and `tests/main/questions.test.js`.
- **Dependencies:** US-0004

**US-0007: Resume stays disabled while an agent session is running the work** ✅ Released in v0.2.4 (intent `261114-custom-plans`)
- As a **developer whose agent is running an intent**, in order to **not be offered a Resume that would type into the running session**, I would like to **have every Resume button stay disabled while an agent session runs the work, even when the agent is quiet**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-14, with a screenshot, and reported several times before: "we still see these buttons active while we work on an intent … it is confusing for the user". Both "Resume at Code Generation (step 5 of 8)" buttons were enabled while `custom-plans` was in flight and Claude ran it in the agent tab. `workingReason()` disabled them only while a tab was busy (output in the last 1.5 s) or a question was open (US-0005). While Claude waits on a background subagent or is between steps, the tab is quiet and no question is open, so Resume turned active.
- **Acceptance Criteria:**
  - [x] While any agent tab of the project is alive (not exited) and the project's active intent is in flight, every Resume button in that project is disabled: under the intent and in the intent list, for the active intent and for other intents. Its title says why: "{harness} kör {intent} — fortsätt i terminalen" / "{harness} is running {intent} — continue in the terminal".
  - [x] The buttons are enabled again when the agent tab exits, or when the active intent is parked or completed.
  - [x] The busy and asking reasons from US-0005 stay, and come first.
- **Notes:**
  - **Where.** `running()` in `src/renderer/TerminalContext.jsx` (any agent tab not exited) and `workingReason()` in `src/renderer/ResumeButton.jsx`. The project's active intent reaches both buttons as `activeIntent` (`ProjectView.jsx` → `IntentDetail.jsx`, and `IntentList.jsx`). The text is `intents.resume.running`.
  - **Tests.** `tests/renderer/ResumeButton.test.jsx` (4 new) and `tests/renderer/TerminalPanel.test.jsx`.
- **Dependencies:** US-0005

**US-0008: The token wave shows from the first reading** ✅ Released in v0.2.4 (intent `261114-custom-plans`)
- As a **developer watching agents work**, in order to **see the token rate in the live token view (US-0207)**, I would like to **see the waveform as soon as the view appears, and new readings at its right edge**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-14 while checking the v0.2.4 build: "everything seem to be working on the 0.2.4 release but i do not see the token cosumption wave". The meters showed, the wave did not. `wavePoints()` placed reading *i* at *i*/119 of the width from the left: one reading is a polyline with one point, which draws nothing, and the next few readings sat in the first pixels on the left.
- **Acceptance Criteria:**
  - [x] With one reading, the wave is a flat line across the full width.
  - [x] The newest reading is always at the right edge; older ones run to the left, and the part before the first reading is the zero line.
  - [x] The rate, the 120-reading history and the animations setting work as in US-0207.
- **Notes:**
  - **Where.** `wavePoints()` in `src/renderer/TokenView.jsx`.
  - **Tests.** `tests/renderer/TokenView.test.jsx`.
- **Dependencies:** US-0207

**US-0009: Resume waits while an agent outside the app runs the work** ✅ Released in v0.2.4 (intent `261114-custom-plans`)
- As a **developer who runs AI-DLC in my own terminal**, in order to **not be offered a Resume that would start the work a second time**, I would like to **have every Resume button stay disabled while an agent outside the app is working on the active intent**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-14 with a screenshot: "and i still see these buttons!!!". Both "Resume at Deployment Execution (step 8 of 8)" buttons were enabled while Claude Code ran `custom-plans` in the person's own terminal. US-0007 only sees the app's own agent tabs, so a session outside the app was invisible.
- **Acceptance Criteria:**
  - [x] While the active intent is in flight and AI-DLC wrote its audit log in the last 10 minutes, every Resume button in the project is disabled. Its title says why: "En agent utanför appen arbetar med {intent} — fortsätt där" / "An agent outside the app is working on {intent} — continue there".
  - [x] When the log has been quiet for 10 minutes, or the intent is parked or complete, the buttons are enabled again at the next refresh.
  - [x] The busy, asking and running reasons from US-0005 and US-0007 stay, and come first.
  - [x] A disabled Resume button looks disabled: both blocks turn grey like every other disabled block, and hovering does not brighten them. (Reported again 2026-11-14 at 14.55: the button was disabled but still amber, because `.resume-button` never had a disabled style.)
- **Notes:**
  - **Where.** `newestMtime()` in `src/main/projectAccess.js`, `activityAt` in `summarizeIntent()` (`src/main/projectService.js`), and `workingReason()` with `ELSEWHERE_MS` in `src/renderer/ResumeButton.jsx`. The text is `intents.resume.elsewhere`.
  - **Limit.** A step that writes nothing to the log for over 10 minutes can turn Resume on early. The button re-checks on the next refresh, not on a timer.
  - **Tests.** `tests/renderer/ResumeButton.test.jsx` (2 new).
- **Dependencies:** US-0007

**US-0010: Timing tests stop failing under a loaded suite** ✅ Released in v0.2.5 (intent `261114-agent-dialogs`)
- As a **developer running the whole suite**, in order to **trust a red run**, I would like to **have the wall-clock tests pass when the code meets its limits, even while the machine is busy**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Found 2026-11-15 during US-0506 Code Generation: "the exact C6 Stop string ends within 100 ms" took 197 ms once in a full parallel run, and earlier `dialogScript` and `watcher` timing tests failed the same way. Each passed on rerun.
- **Acceptance Criteria:**
  - [x] The wall-clock tests in `dialogScript.test.js`, `dialogScriptReply.test.js` and `watcher.test.js` are retried up to twice.
  - [x] No limit changes: every attempt must still meet the full 100 ms, 300 ms or 2.5 s window.
- **Notes:**
  - **Where.** `retry: 2` on the `timed` helpers, the two C6 tests and the `watcher` describe blocks, and (added with US-0410) on the whole `scripts` project in `vitest.config.mjs`, so `agentHooksGuard.test.js` and every other real-time script test is covered.
  - **Limit.** A script that is really too slow still fails, three times in a row.
- **Dependencies:** US-0506

**US-0011: No false Mismatch on a stage built unit by unit** ✅ Released in v0.2.5 (intent `261114-agent-dialogs`)
- As a **developer reading the pipeline**, in order to **trust the Mismatch badge**, I would like to **see a stage whose Units were built in parallel shown as done, with its time, once every Unit is approved**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Reported 2026-11-15: "I also see a mismatch badge on code-generation". `aidlc-state.md` marked Code Generation done; `runtime-graph.json` had it approved but with its times only on the five Units (`instances`), so the app read the stage as not started.
- **Acceptance Criteria:**
  - [x] A stage with no times of its own takes its start from the earliest Unit start, and its completion from the latest Unit end once every Unit is approved.
  - [x] With a Unit still open, the stage has no completion time; a stage with neither times nor Units is unchanged.
  - [x] Its duration shows from those times.
- **Notes:**
  - **Where.** `unitTimes()` in `src/main/parsers/runtimeGraph.js`.
  - **Tests.** `tests/main/parsers.test.js` (1 new).
- **Dependencies:** US-0506

**US-0012: One way to move between panels, and settings that look like the rest of the app** ✅ Released in v0.2.5
- As a **developer using the console every day**, in order to **find every setting in one place and move between panels the same way everywhere**, I would like to **have one navigation pattern and LCARS-styled settings**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Medium
- **Background:** Reported 2026-11-15: "I am not happy with how these views look … I need the navigation between panels to be consistent and cohesive", and "part of the interface elements are not very LCARS".
- **Acceptance Criteria:**
  - [x] A view's sections are picked in the left arm, indented under the view's block, in every view: Settings (Tools … About), Features (Epics | Releases) and Configuration.
  - [x] A project's settings are its Configuration view, with the sections Feature docs, Agent and AI-DLC (the last only in an AI-DLC project). ⚙ on the project block, the menu and Settings › Project all open it; the modal dialog is gone.
  - [x] Settings has no orange frame, no second title and no Close button; the header names the view, and any view block in the arm or Esc leaves it.
  - [x] Choices are LCARS blocks, text fields are LCARS bars, and checkboxes are LCARS pills. Quiet buttons are dark blocks, not outlines. Frames and cards are solid-colour elbows, with no hairline borders.
  - [x] The project notices at the top share one banner style: text on the left, actions on the right.
  - [x] With a view's sections open, the arm still shows every block.
  - [x] The fullscreen toggle is a small control in the header bar's light segment, like the quick commands in the terminal bar, not a large block; the segment turns steel while fullscreen is on.
- **Notes:**
  - **Where.** `src/renderer/ProjectSettingsView.jsx` (was `ProjectSettingsDialog.jsx`), `App.jsx` (`ArmSubtabs`), `ProjectView.jsx`, `FeaturesView.jsx`, `SettingsView.jsx`, `AgentHooksStrip.jsx`, `theme.css`.
  - **Checked** in the built app with screenshots of every view and settings section.
- **Dependencies:** US-0410, US-0603

**US-0013: The intent list and the detail count the same stages** ✅ Released in v0.2.6
- As a **developer reading an intent's progress**, in order to **trust the numbers**, I would like to **see the same count in the intent list and in the intent's detail**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Reported 2026-11-15: "note the discrepancy here - the list says 7/8 but the panel says 8 of 8 are done" (intent `project-defaults`). Its Code Generation was skipped by a jump (`[S]`). The list counted it as a stage left to do, which gave 7/8 with a hollow dot; the detail left it out of its dots but said "Step 8 of 8".
- **Acceptance Criteria:**
  - [x] A stage skipped by a jump (`[S]`) is not counted among the stages to run, so the list's n/m, the detail's dots and its "Step n of m" agree (7/7 for `project-defaults`).
  - [x] The pipeline still shows the skipped stage, muted.
  - [x] An intent whose remaining stages were all skipped counts as finished.
- **Notes:**
  - **Where.** `mergePipeline()` in `src/main/parsers/pipeline.js`.
  - **Tests.** `tests/main/parsers.test.js` (1 new). The fixture's `[S]` observability-setup now leaves the totals one lower in two tests.
- **Dependencies:** US-0102, US-0103

**US-0014: The lifecycle rule prompt says how to replace an older rule** ✅ Released in v0.2.6
- As a **developer setting up or updating a project's feature docs**, in order to **have one story lifecycle rule, not two that drift apart**, I would like to **have the agent take out the older lifecycle rule when it saves the new one**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Reported 2026-11-15. The prompt the app types asks the agent to save the rule through AI-DLC and to replace an older one, but AI-DLC's save command only adds rules. The agent saved the new rule and left the old one in place.
- **Acceptance Criteria:**
  - [x] Given a project whose memory files already hold a story lifecycle rule, when the person sends the app's rule prompt, then the prompt tells the agent to save the new rule through AI-DLC and delete the older line by hand, as the one direct edit allowed, and say which line it took out.
  - [x] The prompt says how to recognise the older rule: a `(story-lifecycle: …)` tag, or an older rule about the status markers.
  - [x] It holds for both delivery settings and both languages, and the prompt stays one line.
- **Notes:**
  - **Where.** `features.prompt.rule` and `features.prompt.ruleContinuous` in `src/shared/locales/en.json` and `sv.json`.
  - **Tests.** `tests/renderer/featureDocsPrompt.test.jsx` (2 new).
  - **This project.** The older Swedish lifecycle rule under `## Mandated` in `aidlc/spaces/default/memory/project.md` was taken out by hand. The new rule is saved under `## Corrections`.
- **Dependencies:** US-0603

**US-0015: The header shows the branch that is checked out now** ✅ Released in v0.2.6
- As a **developer switching branches in the terminal**, in order to **know which branch the app is showing me**, I would like to **see the current branch in the header, also after I switch outside the app**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-15 with a screenshot: after `git switch main` in a terminal, the header still read `FIX/US-0014` while the views already showed `main`'s files, so the lifecycle rule notice looked wrong.
- **Acceptance Criteria:**
  - [x] **Given** the project is open, **when** the branch is switched outside the app, **then** the header shows the new branch within a few seconds, without reopening the project.
  - [x] **Given** a detached HEAD, **then** the header says so instead of showing an old branch name.
  - [x] The notices and views that read files from the project refresh with the branch.
- **Notes:**
  - **Where.** `watchGitHead()` in `src/main/ipc.js` watches `.git/HEAD` and sends `git:headChanged`; the header in `src/renderer/App.jsx` reads the branch again on it and shows `app.detached` for a detached HEAD.
  - **Views.** The feature docs, the lifecycle notice and the intents already reload from their own file watchers when a switch changes the files.
  - **Ceiling.** A project below the repo root, or opened from a worktree (where `.git` is a file), has no `.git/HEAD` to watch; its label stays as first read (`ponytail:` comment).
  - **Tests.** `tests/main/ipc.test.js` and `tests/renderer/AppShell.test.jsx` (1 new each).
- **Dependencies:** US-0502

**US-0016: An older lifecycle rule in other words counts as older, not missing** ✅ Released in v0.2.6
- As a **developer with an older story lifecycle rule in the project's memory**, in order to **be told the rule needs updating rather than that it is missing**, I would like to **have an untagged lifecycle rule recognised even when it does not use all three status markers**.
- **Epic:** EPIC-00
- **Priority:** Low
- **Complexity:** Low
- **Background:** Reported 2026-11-15. `main`'s `project.md` holds an untagged Swedish lifecycle rule with 🚧 and ✅ but no 📋, so the app said "no story lifecycle rule" instead of "out of date".
- **Acceptance Criteria:**
  - [x] **Given** an untagged rule that names 🚧 and ✅, **then** the status is 'older', and the notice says the rule is out of date.
  - [x] **Given** no lifecycle rule at all, **then** the status stays 'missing'.
- **Notes:**
  - **Where.** `ruleStatus()` in `src/main/parsers/releases.js`: an untagged rule now counts as 'older' when it names 🚧 and ✅; 📋 is no longer required. A memory file with no lifecycle markers at all stays 'missing'.
  - **Tests.** `tests/main/releases.test.js` (1 new).
- **Dependencies:** US-0603, US-0014

**US-0017: Only the first terminal tab has the LCARS bow** ✅ Released in v0.2.6
- As a **developer who turns on a second agent tool in a project**, in order to **see the terminal arm drawn as one LCARS frame**, I would like to **have the rounded bow only on the first tab, not on the second agent tab**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Reported 2026-11-15 with a screenshot, right after switching opencode on: the arm beside the terminal showed CLAUDE with the bow, then OPENCODE with a bow of its own, then SHELL as a plain block. "There should be no bow if it is the second AI agent. Only the first one should have a bow."
- **Acceptance Criteria:**
  - [x] **Given** two agent tabs (for example Claude and opencode) and the shell tab, **then** only the first tab in the arm has the bow; the second agent tab and the shell tab are plain blocks.
  - [x] **Given** the second agent tab is the open one, **then** it gets the open colour but still no bow; the first tab keeps its bow.
  - [x] The same holds with Codex or Kiro as the second tool, and with one agent tab after the second tool is turned off again.
- **Notes:**
  - **Where.** `src/renderer/theme.css`: the bow and the taller block moved from `.term-tab--agent` to `.term-tab:first-child`, so every later tab is a plain block whatever its tool.
  - **Tests.** `tests/main/theme.test.js` (1 new).
- **Dependencies:** US-0801, US-0403

**US-0018: The latest agent message stays out of the way** ✅ Released in v0.2.6
- As a **developer with the terminal open**, in order to **keep the LCARS frame on screen**, I would like to **see the latest agent message only when the terminal is hidden, on one line above it**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-15 with screenshots, in v0.2.5: the latest-message line (US-0506) sat below the frame in the bottom-left corner, wrapped word by word, and pushed the whole frame up and out of the window. "We need to be careful with the space… only show notifications like this if the terminal is hidden."
- **Acceptance Criteria:**
  - [x] **Given** the terminal is open, **then** the latest-message line is not shown; the terminal already shows the agent's reply.
  - [x] **Given** the terminal is hidden, **then** the line shows on one row across the frame, just above the hidden terminal, cut with an ellipsis when too long, and the frame keeps its size.
  - [x] **Given** no message yet, **then** nothing is shown (no "no message yet" line).
  - [x] **Given** the agent dialog holds one item, **then** it shows no Previous, position or Next; the separate "Message" label above the title is gone (the title already says it).
  - [x] The suite passes inside the app's own terminal and in a checkout where the app's hooks are installed.
- **Notes:**
  - **Where.** The line had no place in the app's grid and no styles, so it fell into a new row under the left arm. `src/renderer/LatestMessageStrip.jsx` reads the terminal's open state; `src/renderer/theme.css` gives it a `msg` row that is dropped when the line is not shown. `src/renderer/AgentDialog.jsx` pages only with more than one item.
  - **Tests.** `tests/renderer/LatestMessageStrip.test.jsx` (2 new, 1 changed), `tests/main/theme.test.js` (1 new), `tests/renderer/AgentDialog.test.jsx` (1 new), `AgentDialogReply.test.jsx`, `AppShell.test.jsx`. `tests/main/opencodePlugin.test.js` unsets the app's session variables for its no-session case; `tests/helpers/agentHooksFixtures.js` takes the app's own hook entries out of the repository copy.
- **Dependencies:** US-0506

**US-0019: No "two agents at once" notice under the terminal** ✅ Released in v0.2.6
- As a **developer with two agent tabs**, in order to **not be alarmed by a guess**, I would like to **have the "two agents are working at once" line removed**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Reported 2026-11-15 with a screenshot: the line stayed under the terminal while only Claude worked. The app guesses "busy" from when a tab last printed, so a redraw in the idle opencode tab was enough. "It is confusing to the user."
- **Acceptance Criteria:**
  - [x] **Given** two agent tabs that both count as busy, **then** no notice shows and the terminal keeps its height.
- **Notes:**
  - **Where.** `src/renderer/TerminalPanel.jsx`: `useTwoBusyWarning` and the notice removed; the `terminal.twoAgents` text removed from both locales.
  - **Tests.** `tests/renderer/TerminalPanel.test.jsx` (1 changed).
- **Dependencies:** US-0803

**US-0020: A leaner agent dialog** ✅ Released in v0.2.6
- As a **developer getting the agent's messages in the app**, in order to **read and answer them at a glance**, I would like to **see less text and fewer controls, and have Send close the dialog**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-15 with screenshots: every message showed its whole text, an answer field, Open the terminal and Close; choice names and descriptions ran together ("Tag v0.2.6 nowSet the tag…"); the title had an orange focus box. "Show less and have less options… the send button should close the dialog (animated) and we do not always need an input." Agreed in a dialog: as proposed.
- **Acceptance Criteria:**
  - [x] **Given** a message of several paragraphs, **then** only the last one shows, with Show all for the rest.
  - [x] **Given** a message whose last paragraph does not end with a question mark, **then** there is no answer field and no Send, only Close.
  - [x] **Given** a message that asks something, **when** the answer is sent and taken, **then** the dialog closes, folding shut with full motion.
  - [x] A message has no Open the terminal button; questions and permissions keep it as their way out.
  - [x] A choice's description stands on its own line under its name.
  - [x] The title has no focus box when the dialog opens.
- **Notes:**
  - **Where.** `src/renderer/ReplyPage.jsx` (`replyParts`, the field only for a question, `onSent`), `src/renderer/AgentDialog.jsx` (Send closes; Open the terminal only off messages), `src/renderer/theme.css` (choice description, title focus, the fold under full motion), `agentDialog.reply.showAll` in both locales.
  - **Tests.** `tests/renderer/AgentDialogReply.test.jsx` (6 new, 1 changed), `tests/main/theme.test.js` (3 new).
  - **Open.** A question answered in the terminal was still shown in the dialog once (19:3x, 2026-11-15); not reproduced yet, the answered hook should end it.
- **Dependencies:** US-0506, US-0018
---

**US-0021: Editing a plan keeps its copy for every harness** ✅ Released in v0.2.7
- As a **developer who uses both Claude Code and opencode in a project**, in order to **run my own plans from either harness**, I would like **an edit in the plan editor to keep the plan's copy for every harness, not only one**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-15: after the person changed the ultra-express plan's depth to Standard in the plan editor, `.aidlc/scopes/aidlc-ultra-express.md` (opencode's copy) was gone, while `.claude/scopes/aidlc-ultra-express.md` came back with the new depth. "I worry that opencode plan was deleted… it is a bug in the plan editor." The copy was restored by hand.
- **Acceptance Criteria:**
  - [x] **Given** a project with more than one harness, **when** I save an edit to my own plan, **then** every harness that had a copy of it still has one, with the edit in it.
  - [x] **Given** a project with more than one harness, **when** I delete my own plan, **then** every harness's copy is removed and the plan list is rebuilt for each harness.
  - [x] A rebuild that fails for one harness says which harness, and the plan file itself keeps the edit.
  - [x] Every new text goes through `t()` in Swedish and English.
- **Notes:**
  - **Cause, as read in the code.** `applyPlanEdit()` in `src/main/plans.js` removes every harness copy (`removeHarnessCopies`), then runs `aidlc engine graph compile` once, which writes the copy only for the harness it runs as (here Claude Code). The other harnesses' copies stay deleted. `deletePlan()` recompiles the same way.
  - **Fix.** Saving, editing and deleting a plan now compile once per installed harness (each folder with AI-DLC's `tools/`), run with `AIDLC_HARNESS_DIR` set to that folder, which is how the AI-DLC runtime picks the harness it writes for. Saving had the same gap: the `visual-express` plan never reached opencode until this fix.
  - **Tests.** `tests/main/plans.test.js` (save, edit and delete compile for `.claude` and `.aidlc`; a failed compile names its harness).
- **Dependencies:** US-0903, US-0803

---

**US-0022: The token detail view opens in a narrow window too** ✅ Released in v0.2.7
- As a **developer working in a smaller app window**, in order to **see where the tokens go without making the window wider**, I would like to **open the token detail view at any window width**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Low
- **Background:** Found 2026-11-16 while building US-0208. The way into the token detail view is the small token view and the "Tokens ›" button in the intent's right column (`.readout-col`), which `theme.css` hides below 1280 px (`@media (max-width: 1280px) { .readout-col { display: none; } }`). In a narrower window the view cannot be opened at all.
- **Acceptance Criteria:**
  - [x] **Given** a window narrower than 1280 px, **when** I look at an intent, **then** there is a way to open the token detail view (for example a "Tokens" button in the intent header), reachable by keyboard.
  - [x] **Given** the token detail view open in a narrow window, **then** its right column stacks under the charts and nothing scrolls sideways.
  - [x] Every new text goes through `t()` in Swedish and English.
- **Notes:** **Fix.** A Tokens button in the intent header, shown only below 1280 px where the readout column hides; focus returns to whichever button opened the view. The view's right column already stacks under the charts below 900 px. **Tests.** `tests/renderer/TokenDetail.test.jsx`, `tests/main/theme.test.js`. **Where.** `src/renderer/IntentDetail.jsx`, `src/renderer/TokenDetail.jsx`, the `.readout-col` rule in `src/renderer/theme.css`.
- **Dependencies:** US-0208

---

**US-0023: Clear the npm audit warnings** ✅ Released in v0.2.7
- As a **maintainer of a public repository**, in order to **ship without known vulnerable packages**, I would like **`npm audit` to report no critical or moderate issues**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Found 2026-11-16 while building US-0208: `npm audit` reports 8 issues, all with a fix available. Critical: `dompurify` (pulled in through `monaco-editor`). Moderate: `electron-builder` and its `app-builder-lib`, `dmg-builder`, `electron-builder-squirrel-windows`, `@electron/universal`, and `minimatch`. Low: `monaco-editor`.
- **Acceptance Criteria:**
  - [x] `npm audit` reports no critical or moderate issues; any low one left is named here with why.
  - [x] The app still builds the macOS `.dmg` and the Linux `.deb` in CI, and the editor (US-1001) still opens and saves files.
  - [x] The full test suite stays green.
- **Notes:** Try `npm audit fix` first; a major bump of `electron-builder` or `monaco-editor` needs its release notes read. Consider an `npm audit --audit-level=moderate` step in the CI `verify` job so new issues show up on every pull request.
- **Fix.** `npm audit fix` offered only downgrades (electron-builder 25.1.0, monaco-editor 0.56.0), so `package.json` pins the patched transitive versions with `overrides`: `dompurify` ^3.4.18 (five advisories up to 3.4.16, used by monaco-editor) and `minimatch` ^11.0.8 for the vulnerable 7–11.0.0 range (GHSA-g3hv-75wg-m249, used by electron-builder). `npm audit` now reports 0 vulnerabilities; the Mac app packages locally and CI builds both packages. An audit step in CI was not added.
- **Dependencies:** none

---

**US-0024: The "Tokens over time" chart is drawn** ✅ Released in v0.2.8
- As a **developer watching agents work**, in order to **see how the tokens build up over time**, I would like **the token detail view to draw the "Tokens over time" chart, not only its legend**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Found 2026-11-16 on intent `261116-agent-progress`, Reverse Engineering running, Live, 6.3 M tokens, "0:08 · 12 readings". In the token detail view, "Tokens over time" with Diagram selected shows the switch and the legend (input, output, cache write 1 h and 5 m, cache read) but no chart; the per-stage, per-agent and per-model splits and the "Rate now" sparkline in the right column are drawn.
- **Acceptance Criteria:**
  - [x] **Given** an intent with two or more token readings, **when** I open the token detail view with Diagram selected, **then** the chart is drawn with one series per token kind and the figures behind it on hover or focus.
  - [x] **Given** fewer readings than a chart needs, **then** the view says so in one sentence instead of showing an empty area (US-0208's rule for missing data).
  - [x] A test fails without the fix and passes with it; the full suite stays green.
- **Notes:** Start from the root cause: the chart's data (readings in `.thadeus/tokens/`), its width (a zero-width container would draw nothing) or the Diagram branch in `src/renderer/TokenDetail.jsx` and `src/renderer/tokenChart.js`. Runs on the `quick-fix` plan.
- **Dependencies:** US-0208

---

**US-0025: Agent progress shows a running build when the inflight file is empty** ✅ Released in v0.2.9
- As a **developer watching agents work**, in order to **see that a build is running**, I would like **the "Agenternas framsteg" panel and "Arbetar nu" to show a running AI-DLC agent even when AI-DLC's inflight file is missing or empty**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-16: a Code Generation developer agent was running in another project, but the panel said "Inga agenter arbetar i den här intenten just nu." Claude Code runs a small helper agent after every main turn (prompt suggestion); its SubagentStop makes AI-DLC log `SUBAGENT_COMPLETED` with `Agent Type: unknown` and clear the inflight entry, so `aidlc/.aidlc-subagent-inflight` was gone or held only another session's entry, and `workingAgents` showed nothing (or only the newest dispatch).
- **Acceptance Criteria:**
  - [x] **Given** an open `aidlc-developer-agent` dispatch in Code Generation and no inflight file, **when** I open the agent progress, **then** the build row shows.
  - [x] **Given** `SUBAGENT_COMPLETED` events with `Agent Type: unknown`, **then** they neither close nor hide a known agent's row.
  - [x] **Given** an older open dispatch of the same agent type in the same stage (refused or interrupted), **then** the later dispatch replaces it, and a completed stage drops its open dispatches and reviews.
  - [x] A test fails without the fix and passes with it; the full suite stays green.
- **Notes:** **Fix.** `workingAgents` reads the audit log alone and skips `unknown`; one open dispatch per agent type and stage (a `ponytail:` comment names the limit for parallel same-type agents). Open Unit builds and reviews still show only while the inflight file has entries. **Tests.** `tests/main/workingAgents.test.js` (with a trimmed real audit excerpt), `tests/main/agentProgress.test.js`. **Where.** `src/main/projectService.js`, `src/main/parsers/agentProgress.js`. An upstream fix belongs in AI-DLC's SubagentStop hook: ignore completions with no known agent type instead of clearing the inflight entry.
- **Dependencies:** US-0507, US-0901

---

**US-0026: The agent dialog is not left empty at a new session, and offers /clear or /clear + resume** ✅ Released in v0.2.9
- As a **developer starting a new Claude Code session**, in order to **carry on without a dead dialog in the way**, I would like **the agent dialog to show something I can act on at that moment: start a clean chat with `/clear`, or `/clear` and then `/aidlc --resume`**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-17: when a new session starts, the agent dialog stays open with no text and no buttons, and the only way out is to close it. That is also the moment the person usually wants a fresh context (the cost rule: park, then resume in a fresh session), so the dialog can offer it.
- **Acceptance Criteria:**
  - [x] **Given** a new session starts while the agent dialog is open, **then** the dialog never shows a page with no text and no choices: an event with nothing to show closes its page (or the dialog when it was the last one).
  - [x] **Given** a Claude Code project at a new session (or a parked workflow), **when** the dialog offers the next step, **then** it has two choices: "/clear" (sends `/clear` to the session's terminal) and "/clear + /aidlc --resume" (sends `/clear`, waits until the new session is ready, then sends `/aidlc --resume`).
  - [x] **Given** a harness other than Claude Code, **then** the choices are not shown (or use that harness's own commands).
  - [x] Both choices are reachable by keyboard, LCARS look, and every text goes through `t()` in Swedish and English.
  - [x] A test fails without the fix and passes with it; the full suite stays green.
- **Notes:** Start from the root cause: which event opens the empty page (a SessionStart or `ended` hook event with no questions, see `statusOf` and `HookPage` in `src/renderer/AgentDialog.jsx` and the states in `src/main/agentPermissions.js` / `src/main/agentEvents.js`). Send the commands through the existing terminal path (`TerminalContext`). Runs on the `quick-fix` plan.
- **Implementation (Code Generation, 2026-11-17, built with US-0213):** The empty page was a reply with no visible text: a `Stop` (or an opencode idle) whose last message is empty, whitespace or only invisible characters became a shown reply with no text and no choices, and opened the dialog. `agentReplies.js` now opens no page for it (an older reply of the tab still moves on), so every caller is covered. The new-session page comes from THADEUS's `SessionStart` entry (source `startup` or `resume`, with an intent open) and offers `/clear` and `/clear + /aidlc --resume`; opencode uses `/new`; other harnesses get no page.
- **Build and Test (2026-11-17, intent `261117-session-handoff-dialog`):** the regression test in `tests/main/agentEventsReply.test.js` fails without the fix and passes with it; 1796/1796 tests. The LCARS look of the page is checked by eye in the running app before the v0.2.9 tag.
- **Dependencies:** US-0506

**US-0027: The app follows the repository's new name, ai-dlc-thadeus** ✅ Released in v0.2.9
- As a **developer using THADEUS**, in order to **keep getting updates and reach the right GitHub pages**, I would like **the app to use the repository's new name, `tochman/ai-dlc-thadeus`**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Low
- **Background:** Reported 2026-11-17: the repository was renamed from `tochman/aidlc-dash` to `tochman/ai-dlc-thadeus`. GitHub forwards the old address, but the updater compares each release file's address with `https://github.com/tochman/aidlc-dash/releases/download/<tag>/<name>` as text (`assertOwnAsset`, `src/main/updater.js`). GitHub now returns the new name, so every installed copy up to v0.2.8 refuses every update as "not this repository's own file". Installed copies cannot be fixed from here: they must download v0.2.9 by hand once.
- **Acceptance Criteria:**
  - [x] **Given** a release of `tochman/ai-dlc-thadeus`, **when** the app checks for updates, **then** it accepts that repository's own release files and still refuses any other repository's.
  - [x] The repository name is defined once and used by the updater (`REPO`), the Issues link (`src/main/menu.js`), the repository link (`src/main/ipc.js`), `package.json` `homepage` and `README.md`. No `tochman/aidlc-dash` address is left in the app or its tests.
  - [x] The old package and settings-folder names stay: `aidlc-dash` in `electron-builder.yml` (`--replaces`, `--conflicts`) and the `userData` folder in `src/main/index.js`. These are names, not addresses.
  - [x] The v0.2.9 release notes tell users on v0.2.8 or earlier to download v0.2.9 by hand once, because their copy cannot update itself across the rename.
  - [x] A test fails without the fix and passes with it; the full suite stays green.
- **Notes:** Runs on the `quick-fix` plan, after the US-0213/US-0026 intent. The local git remote was already pointed at the new address on 2026-11-17.
- **Done (2026-11-17, without AI-DLC, branch `fix/US-0027`):** `APP_REPO` and `APP_REPO_URL` in `src/shared/appName.js` are the one place the repository is named. The updater (`REPO`), the Issues link, the About links, `package.json` and the README use them. `tests/main/appName.test.js` fails while any `tochman/aidlc-dash` address is left under `src/`, in `package.json` or in the README. The download-by-hand note for v0.2.8 and earlier is on the v0.2.9 release checklist (`docs/releases/0.2.9.md`). 1797/1797 tests pass.
- **Dependencies:** US-0407, US-0413 (the updater)

**US-0028: The pipeline view does not warn about a missing runtime-graph.json that is expected** ✅ Released in v0.2.10
- As a **developer watching an intent in the pipeline view**, in order to **tell a real problem from a normal state**, I would like **the view to show no warning-like note when runtime-graph.json is simply not there yet, and a calm one when it cannot be there**.
- **Epic:** EPIC-00
- **Priority:** Low
- **Complexity:** Low
- **Background:** Reported 2026-11-18. The pipeline view kept saying "runtime-graph.json is missing (it is git-ignored). Status comes from aidlc-state.md." (`pipeline.noGraph`, `src/renderer/Pipeline.jsx`). The note is shown for any intent without the file (`hasGraph` false). That fits two normal cases. A new intent has no file yet, because AI-DLC writes it once the workflow records stage timings; this happened for `261118-release-0-2-9`. An intent from another clone never has the file, because it is git-ignored and stays on the machine that made it. In both cases the status read from `aidlc-state.md` is correct; only timings and the Unit graph are missing.
- **Acceptance Criteria:**
  - [x] **Given** an intent with no runtime-graph.json and no completed stage, **when** I open its pipeline view, **then** no note about the file is shown.
  - [x] **Given** an intent with no runtime-graph.json and at least one completed stage (for example one made on another machine), **when** I open its pipeline view, **then** it shows one calm sentence that timings are kept only on the machine that ran the work, not a warning.
  - [x] **Given** a runtime-graph.json that exists but cannot be read, **then** the view still warns, as today (`buildDetail` warnings).
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Touches `src/renderer/Pipeline.jsx` and the `pipeline.noGraph` keys in `sv.json` and `en.json`.
- **Done (2026-11-18, quick-fix workflow `261118-calm-pipeline-note`, branch `fix/US-0028`):** `Pipeline.jsx` shows the `pipeline.noGraph` note only when runtime-graph.json is missing and at least one stage is done (`data-testid="pipeline-timings-note"`), with the new calm text in Swedish and English. The unreadable-file warning from `buildDetail` is unchanged. Three new tests in `tests/renderer/Pipeline.test.jsx`; 1882/1882 tests pass, 92.3% line coverage.
- **Dependencies:** none

**US-0029: Moving a story to another release leaves its row in the old release plan** ✅ Released in v0.2.10 (intent `261118-release-row-move`)
- As a **developer planning releases in the app**, in order to **trust the release plan files**, I would like **a story moved to another release to leave the old release's plan file**.
- **Epic:** EPIC-00
- **Priority:** Low
- **Complexity:** Low
- **Background:** Reported 2026-11-18. US-0028, US-0215 and US-0805 were moved from v0.3.0 to v0.2.10. The release list showed v0.3.0 as empty, because it reads each story's "for vX.Y.Z" note, but `docs/releases/0.3.0.md` still listed all three. `writePlanRow` in `src/main/releases.js` adds the row to the new release's plan file and never removes it from the old one. The stale rows were removed by hand.
- **Acceptance Criteria:**
  - [x] **Given** a story listed in one release's plan file, **when** I move it to another release, **then** its row is removed from the old file and added to the new one.
  - [x] **Given** the old file then holds no rows, **then** it is left as the heading only, as a new release is created.
  - [x] A file changed since it was read is not overwritten (the existing hash check).
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Touches `writePlanRow` and `addPlanRows` in `src/main/releases.js` and `src/main/parsers/releases.js`.
- **Done (2026-11-18, quick-fix, branch `fix/US-0029`):** `setStoryRelease` reads the story's old release, and the new `dropPlanRow` takes its row out of that release's plan file through `removePlanRows` (`src/main/parsers/releases.js`) with the hash check. Removing a story from a release still leaves its row. 1883/1883 tests pass.
- **Dependencies:** US-0606

**US-0030: Agent progress keeps an old state and is vague about what an agent is doing** ✅ Released in v0.2.10 (intent `261118-honest-agent-progress`)
- As a **developer watching an intent while agents work**, in order to **know what is happening without reading the terminal**, I would like **each agent row in Agent progress to show its task, its step in the plan, and what it is doing right now, and the main row to show its real state**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-11-18 during US-0215's Code Generation. The token view's Agent progress showed "Main · Claude Code — waiting for your permission (5 min)" while main was waiting for a background agent, with no permission prompt open. The developer row said only "developer — running Bash (0 s)". Claude Code's own status line said more at the same moment: the task "Build US-0215 token history" and the activity "Rerunning view tests after fixing expectation". Earlier runs showed "step n of m" (`tokenDetail.progress.steps`, from the plan's ticked steps, US-0507). This time no step count showed, though the plan (`construction/code-generation/code-generation-plan.md`, a zero-Unit plan at stage level) was being ticked. Hypotheses to check: the step count reads only per-Unit plans, and a permission state from the hook events (US-0214) is never cleared when the wait ends.
- **Acceptance Criteria:**
  - [x] **Given** main is waiting for a background agent or working, with no permission prompt open, **when** I look at Agent progress, **then** the main row does not say it is waiting for my permission; a permission state clears as soon as the permission is answered or the next event arrives.
  - [x] **Given** an agent was started with a task description (for example "Build US-0215 token history"), **then** its row shows that task next to the agent's name.
  - [x] **Given** the agent works through a plan with checkboxes, Unit or stage level (zero-Unit), **then** its row shows "step n of m" from the ticked steps, as before.
  - [x] **Given** the agent is running a tool, **then** the row says what it does in words when that is known (the tool call's description, for example "Rerunning view tests after fixing expectation"), not only the tool's name; with no description it falls back to "running Bash".
  - [x] A state that has had no new event for a while says how long ago it was seen, so an old state is not shown as current.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look; status is never shown by colour alone.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** Runs on the `express` plan (decided 2026-11-18), not `quick-fix`. Likely touches `src/main/parsers/agentProgress.js`, `src/main/agentEvents.js` (the hook event state) and `src/renderer/AgentProgress.jsx`. Screenshot of the report: the token view of `261118-finished-token-history`, 2026-11-18 19:51.
- **Done (2026-11-18, express workflow `261118-honest-agent-progress`, branch `fix/US-0030`):** A permission request now lands on the row of the agent that asked (`src/shared/agentActivity.js`, `src/main/agentEvents.js`), and main shows "waiting for <agent>" until that wait ends; an answer in the app clears it. `src/main/agentAdapters.js` lets two bounded texts through `agentLine()` (one line, at most 80 characters, outside paths hidden): the tool call's description and the Agent tool's task, which deliberately relaxes US-0214's identifiers-only rule. Claude Code's SubagentStart carries no task or parent id, so a task is paired with its agent by type and order. Hook rows take "step n of m" from the audit build row of the same agent (`src/renderer/AgentProgress.jsx`), and any row quiet for 30 s shows "seen N ago". 1931/1931 tests pass, 92.32% line coverage. Known limit: two agents of the same type started at the same moment may swap tasks.
- **Dependencies:** US-0507, US-0214

**US-0031: The agent dialog opens on the page that just arrived, never on the message read last** ✅ Released in v0.2.10
- As a **developer answering the app's dialogs**, in order to **trust that what I read and pick belongs to the moment I am in**, I would like **the dialog to open on the page that just arrived, and an old page that is already answered never to show as the current one**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-11-18: "the dialogs seem a bit flaky. quite often they seem to hang on to old messages and next time a dialog is shown the old message is still there. this is mostly when we display if we want to compact or create new session." Two things meet. The dialog keeps the page it was last on (`pageId`, `lastIndex` in `AgentDialog.jsx`) across being closed and opened again, and only falls back to the newest event when that page has left the list; a new event arriving while the dialog is closed opens it (`setPopupOpen(true)` in `App.jsx`) without naming a page. And a page that is no longer waiting stays in the store's list: `move` in `agentEvents.js` deletes an event only on `ended`, so a question in `sent` or `handedBack`, and a reply in `stale`, are still pager items. `byPager` puts the handoff page last (rank 2, after questions and replies), so an old answered question always wins over the compact / fresh-session page — which is why it shows up mostly there. The same list decides `hasNewQuestion` in `App.jsx`, so settled pages also keep the dialog from closing by itself once nothing new is waiting. Hypotheses to check while building: the reopening rule (which page shows when the dialog is opened by a new event), the dialog's "still something open" test, and whether a handoff page can be replaced by a newer offer without the person seeing it.
- **Acceptance Criteria:**
  - [x] **Given** the dialog was closed on a page that is still in the list, **when** a compact, fresh-session or gate page arrives and the dialog opens, **then** that page is the one shown, not the earlier message; the earlier page is still reachable with Previous/Next.
  - [x] **Given** the page on screen is settled (sent, handed back or stale) and a new page arrives while the dialog is open, **then** the new page takes over.
  - [x] **Given** the dialog is open on a live page and a new page arrives, **then** the page being read stays put and "+n nya" counts the new one, as today (BR2.1 unchanged).
  - [x] **Given** only settled pages are left and nothing is waiting, **then** the dialog closes by itself, as it does when no event is left.
  - [x] **Given** Claude Code and opencode, both behave the same; the fresh-session choice is still typed through the existing handoff path.
  - [x] Every text goes through `t()` in Swedish and English, in the LCARS look; a state is never shown by colour alone.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Most likely touches `src/renderer/AgentDialog.jsx` (the page it opens on and `lastIndex`), `src/renderer/App.jsx` (`hasNewQuestion`, `receiveAgentEvents`) and, if a settled page should leave the list sooner, `src/main/agentEvents.js` (`move`, `KEPT`, `OPEN`). Existing tests: `tests/renderer/AgentDialog.test.jsx`, `tests/renderer/AgentDialogHandoff.test.jsx`, `tests/main/agentEvents.test.js`. Keep the deliberate rule that a page stays put while it is being read — the fix is about which page is shown when the dialog opens or when the shown page is already finished.
- **Done (2026-11-19, express workflow `261118-dialog-newest-page`, branch `fix/US-0031`):** When new pages open a closed dialog, it now opens on the first of them in pager order (`popupFocus` from `receiveAgentEvents` in `src/renderer/App.jsx`); an open dialog is never moved. A page that is over (`isSettled` in `src/shared/agentOrder.js`: a hook page in `sent`, `handedBack`, `stale` or `ended`) gives way to the first page that arrived after it (`src/renderer/AgentDialog.jsx`), and no longer holds the dialog open (`hasNewQuestion`). `src/main/agentEvents.js` is unchanged, so settled pages stay reachable with Previous/Next. 1970/1970 tests pass, 92.4% line coverage. The hook timing test (`tests/main/agentHooksGuard.test.js`, 100 ms) fails while the machine is heavily loaded; it passes otherwise.
- **Dependencies:** US-0506, US-0213, US-0026

**US-0032: An agent never commits a feature-doc change the app is about to commit** ✅ Released in v0.2.11 (intent `261119-one-committer-rule`)
- As a **developer working with an agent in the app**, in order to **get one commit per change, made by one committer**, I would like **agents to leave feature-doc changes on `main` to the app, which commits and pushes them (US-0608)**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-19: "that should never happen", about the double commit. Twice in one session, an agent on `main` changed `docs/FEATURES.md`, an epic file and a release plan, and then committed them itself. The app had already committed and pushed them (`de085ed`, `3349d29`), as US-0608 intends, so the agent's commit found nothing and its message was lost. Two committers race for the same change. Nothing tells the agent that the app commits feature docs: the THADEUS rule pack (US-0212, `COST_RULES_PACK` in `src/shared/costRules.js`) has no such rule.
- **Acceptance Criteria:**
  - [x] The THADEUS rule pack carries the rule, in `project.md`: "On `main`, NEVER commit `docs/FEATURES.md`, `docs/features/` or `docs/releases/`; THADEUS commits and pushes them." It is written by the pack's existing preview and save (US-0212), so a project that already has the pack is offered the new line.
  - [x] **Given** a story branch, **then** the rule does not apply: the story's own markers and criteria stay with the story and are committed with it, as US-0608 says.
  - [x] **Given** an agent on `main` that changes a feature doc and follows the rule, **then** exactly one commit holds the change, the app's.
  - [x] The pack stays within its limits (US-0212 NFR2), and the clash check against `team.md` and `org.md` still runs.
  - [x] A test fails without the fix and passes with it (the shipped pack holds the rule); the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Touches `src/shared/costRules.js` and its tests. The app's commit subject can name a story that is only mentioned (`3349d29` named US-0503, a dependency); that is US-0033.
- **Dependencies:** US-0212, US-0608

**US-0033: The app's commit subject names only the stories that changed** ✅ Released in v0.2.11
- As a **developer reading the history of `main`**, in order to **see from a commit's subject which stories it changed**, I would like **the app's feature-doc commits to name only the stories whose own text changed**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-11-19. `3349d29` named US-0503, which the commit only mentions as a dependency of US-1405. `b2ed89e` added one story to EPIC-00 and named all 32 of its stories, because the epic's "Stories:" line changed. The cause: `splitChange` in `src/main/parsers/features.js` gives each changed block every `US-` id in its text (`storyIdsIn`), and `subjectOf` in `src/main/planningSync.js` puts them all in the subject.
- **Acceptance Criteria:**
  - [x] **Given** a story block changes, **then** the subject names that story, from its heading (`**US-XXXX: …**`), and not the stories its text only mentions (Dependencies, Background, Notes).
  - [x] **Given** only an epic's header, "Stories:" line or "Status" line, a `FEATURES.md` row or a release plan row changes, **then** the subject names the stories added, removed or moved there, not every story the line lists. When none can be told, it reads `docs: update the feature docs`.
  - [x] **Given** a new story is added, **then** the subject names that story alone (for `b2ed89e`: `docs: update US-0032`).
  - [x] A long subject is cut after five stories, with "and N more" (e.g. `docs: update US-1401, US-1402, US-1403, US-1404, US-1405 and 2 more`).
  - [x] Telling the story branch's own changes from the rest (US-0608 FR3) still works, and its tests stay green.
  - [x] A test fails without the fix and passes with it, with both commits above as cases; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. `splitChange` decides both the subject and what is the story's own on a story branch. Keep them apart, or check that a block's own id (from its heading) is also right for the story-branch split. Touches `src/main/parsers/features.js`, `src/main/planningSync.js` (`subjectOf`) and their tests.
- **Dependencies:** US-0608

**US-0034: The Linux update installs, or says why it cannot and what to run** ✅ Released in v0.2.12
- As a **developer updating the app on Linux**, in order to **get the new version without guessing**, I would like **the update to ask for my password as before, and when it cannot, to show the real reason and the command to install it myself**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-19 on v0.2.11: the update stopped with "Command failed: pkexec dpkg -i <file>". Run in a shell, the same command says "pkexec must be setuid root"; earlier releases asked for the password. The updater runs `pkexec` by name through the login shell's PATH (`runFixed`), so a `pkexec` without the setuid bit earlier in PATH (Homebrew, Nix, conda, `~/.local/bin`) is the one that runs. `firstLine()` in `src/main/updater.js` keeps only Node's "Command failed" line, so the reason on the next line is lost.
- **Acceptance Criteria:**
  - [x] **Given** an update on Linux, **then** the app runs `/usr/bin/pkexec /usr/bin/dpkg -i <file>` by absolute path, not whatever `pkexec` comes first in PATH.
  - [x] **Given** a step fails, **then** the message shows the reason the command printed (its last stderr line, or its exit code), not "Command failed: …".
  - [x] **Given** pkexec cannot ask for the password (not setuid root, no authentication agent, not found), **then** the app asks for the person's password in its own dialog and installs with `sudo -S /usr/bin/dpkg -i <file>`, the password passed on stdin only, never logged, stored or put on the command line.
  - [x] **Given** a wrong password, **then** the dialog says so and asks again; **given** the person cancels it, **then** the running version stays and the notice shows the command to install it by hand, `sudo apt install <file>`, with the file's full path.
  - [x] **Given** the person closes pkexec's own password dialog, **then** the app does not ask again with its own.
  - [x] Every new text goes through `t()` in `sv.json` and `en.json`.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan, then ships alone as hotfix v0.2.12. Touches `src/main/exec.js` (stdin `input`), `src/main/updater.js`, `src/main/ipc.js`, `src/renderer/UpdateNotice.jsx`, the locales and their tests.
- **Dependencies:** US-0413

**US-0035: The app finds the agent CLIs even when the login shell is slow to start** ✅ Released in v0.2.13
- As a **developer who installs Claude Code through nvm**, in order to **use the agent tabs right after I open the app**, I would like **the app to find `claude` on my login shell's PATH, and to look again when I scan, even when the shell took long to start once**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-20 on the installed v0.2.12: the app could not find the Claude Code CLI, and scanning in Settings › Tools did not find it either. `claude` was at `~/.nvm/versions/node/v22.14.0/bin/claude`, on PATH only through `~/.bash_profile` (nvm, RVM and several `brew --prefix` calls). `loginPath` in `src/main/exec.js` gives the login shell 5 s, falls back to the app's own PATH (no nvm) when it is slower, and keeps that answer for the whole run, so every later scan uses the same PATH. Likely cause; not yet confirmed from a log.
- **Acceptance Criteria:**
  - [x] **Given** the login shell does not answer in time, **then** the app uses its own PATH for that call and does not keep it: the next lookup asks the login shell again.
  - [x] **Given** a scan in Settings › Tools, **then** the PATH is read again from the login shell, so a tool installed or moved while the app runs is found.
  - [x] **Given** a slow login shell (around 5–10 s), **then** the lookup still gets its PATH; the time limit is longer than 5 s.
  - [x] **Given** the fallback was used, **then** the tool's row says the login shell's PATH could not be read, so the person knows why it is missing.
  - [x] Every new text goes through `t()` in `sv.json` and `en.json`.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Touches `src/main/exec.js` (`loginPath`), `src/main/tools.js`, the Tools view's row and their tests. Workaround until it ships: restart the app, or choose the path in Settings › Tools.
- **Dependencies:** US-0405, US-0410

**US-0036: On a story branch, the planning views show main's releases** ✅ Released in v0.2.13
- As a **developer planning releases while a story branch is checked out**, in order to **see and use a release as soon as it is on `main`**, I would like **the Releases and Features views to show the planning that is on `main`, not the older copy in my branch**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-20 on `feat/US-1408`: release v0.2.13 was pushed to `main` (`81f2107`, `a43f224`), but the app did not show it. The planning views read `docs/releases/` and the epic files from the checkout. On a story branch, `planningSync.js` keeps only the story's own blocks in the checkout and commits everything else to `main` through `dash/planning`, so a release made on `main` after the branch was cut stays out of sight until the branch merges `main`. Edits made in the branch to other stories were also put back, and the queue then showed seven "has changed on the target as well" conflicts against `main`.
- **Acceptance Criteria:**
  - [x] **Given** a story branch is checked out, **then** the Releases view and the epic and story statuses show the planning on `origin/main` (read with git, without changing the checkout), with the story branch's own story blocks on top.
  - [x] **Given** a release or story is added on `main` by another clone or straight to `main`, **then** it shows after the next fetch, without merging `main` into the branch.
  - [x] **Given** the planning sync queue holds an older copy of a file than `main` has, and nothing in it is newer, **then** the app drops it by itself instead of offering "Use mine", which would overwrite `main` with the older copy.
  - [x] The view says which branch its planning comes from.
  - [x] Every new text goes through `t()` in `sv.json` and `en.json`.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Likely touches `src/main/planningSync.js`, `src/main/features.js` (where releases are loaded), `src/main/git.js` and their tests. Workaround until it ships: merge `main` into the story branch.
- **Dependencies:** US-0608, US-0032

---

**US-0037: The intent head shows one clear control per state, in the LCARS look** ✅ Released in v0.2.14
- As a **developer looking at an intent in flight**, in order to **read the intent head at a glance and know which button does what**, I would like **the park and resume controls, the step and the cost to fit the head's LCARS layout, say each thing once, and never offer two buttons for the same action**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Medium
- **Background:** Reported 2026-11-20 on intent `261120-us0311-agi-absence-on`. Park shows as a small, top-aligned 32 px block with its label pressed against the edge, wedged between the title and the tall pill-shaped "Resume at …" button. It does not line up with the resume button or the chips, and pushes the head out of shape. `ParkControls` (`src/renderer/IntentDetail.jsx`) renders `lcars-block--sm` as its own flex item in `.intent-head`, which aligns items to the top (`src/renderer/theme.css`, US-0510). Seen again 2026-11-22 on the parked intent `261119-spec-kit-framework`, and the person asked to revisit the logic as well as the look. For a parked intent the head shows three elements for one state: the orange "Parked at Functional Design" pill, an "Unpark" block jammed against it, and "Resume at Functional Design in Claude", which unparks too (`unparkThenResume` in `src/renderer/ResumeButton.jsx`). The step shows twice ("(Step 11 of 16)" on the resume button, "Step 11 of 16" in the progress row) and the sidebar reads "Stages 10/16" beside it. The progress row says "In progress · Functional design" while the intent is parked. The sidebar's cost ("recorded $136.12 · at current prices $134.67") wraps into five large lines.
- **Acceptance Criteria:**
  - [x] **Given** the active intent in flight and not parked, **then** the head shows Resume and Park side by side, the same height, aligned, with padding around their labels.
  - [x] **Given** a parked intent, **then** the head shows the parked state once, as an LCARS element, and one action, "Unpark and resume at <stage>"; there is no separate Unpark button doing half of the same thing.
  - [x] **Given** a parked intent, **then** the progress row says it is parked at its stage, not "In progress".
  - [x] The step is shown once, in the progress row; the resume button names only the stage. The sidebar's stage count is labelled so it does not read as a different step.
  - [x] The sidebar's cost fits its column at its normal size, without wrapping into large lines.
  - [x] **Given** a narrow window, **then** the head wraps cleanly, with Park staying next to Resume.
  - [x] The look follows the LCARS interface. Every new text goes through `t()` in `sv.json` and `en.json`.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Likely touches `src/renderer/IntentDetail.jsx` (`ParkControls`, the head and progress row, the sidebar), `src/renderer/ResumeButton.jsx`, `src/renderer/theme.css` and their tests.
- **Dependencies:** US-0510

---

**US-0038: An old planning commit the target has moved past never blocks the planning sync** ✅ Released in v0.2.14
- As a **developer planning releases in the app**, in order to **trust that what I plan reaches `main`**, I would like **the planning sync to recognise a change that `main` has already moved past, and to keep pushing everything else**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-20 after the v0.2.13 release. The app's `dash/planning` branch still held `6502115 docs: update US-0035` from 07:31: the first one-story draft of `docs/releases/0.2.13.md`. The full plan reached `main` later through the story and release pull requests, so every push cycle rebased that commit onto `origin/main`, conflicted on the file and stopped with "The planning conflicts with main … Nothing was pushed". From then on nothing the app recorded was pushed. A content entry from 12:39 held the same file's pre-release text ("📋 Planned") and showed "has changed on the target as well". The older-copy check from US-0036 FR2.3 did not catch either, because neither text was ever committed on `main`. The commit subject also named US-0038 before this story existed: `addContent` (`src/main/planningRecord.js`) merges the story ids of every earlier version of an entry and never drops them.
- **Acceptance Criteria:**
  - [x] **Given** a commit on `dash/planning` conflicts with the target on a file the target changed after that commit was made, **then** the app does not stop every later push: it offers "Keep theirs" for that file (dropping its change), and the push of everything else goes ahead.
  - [x] **Given** a waiting entry or app commit for a release plan whose release is tagged on the target, **then** the app drops it by itself and logs why, without offering "Use mine".
  - [x] **Given** an entry's text changed several times before its commit, **then** the commit subject names only the stories its final change is about (US-0033 still holds).
  - [x] **Given** the push is blocked, **then** the Planning sync row says which commit or entry blocks it and what to choose, instead of only "tries again at the next interval".
  - [x] Every new text goes through `t()` in `sv.json` and `en.json`.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Likely touches `src/main/planningSync.js` (`pushFrom`, `pushAll`, `replayStep`), `src/main/planningRecord.js` (`addContent`), the planning sync row in the Releases view and their tests. The 2026-11-20 block was cleared by hand: delete `dash/planning` and choose "Keep theirs" for `docs/releases/0.2.13.md`.
- **Dependencies:** US-0036, US-0608

---

**US-0039: Fresh session and Compact act now, or ask AI-DLC to park, instead of waiting for an idle that never comes** ✅ Released in v0.2.14
- As a **developer whose AI-DLC session has grown large**, in order to **really get a fresh session when I pick one**, I would like **the handoff dialog to act at once when it is safe, and otherwise to tell AI-DLC to stop at its next safe point so the app can clear and resume**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-22. Choosing Fresh session (or Compact) shows "Waiting until the agent is idle…" and nothing happens. `sendHandoff` (`src/renderer/terminalControl.js`) types nothing until `isIdle` (`src/main/sessionHandoff.js`) is true, for up to 30 minutes. `isIdle` is false while a question is open, which includes the AI-DLC gate the page itself was offered at, and false all through an autonomous run that never stops.
- **Acceptance Criteria:**
  - [x] **Given** AI-DLC waits at a gate (its question is open), **when** I pick Fresh session, **then** the app hands the question back, and types `/clear` and `/aidlc --resume` at once; the gate shows again in the new session.
  - [x] **Given** the agent is working, **when** I pick Fresh session, **then** the app types one line into the session asking AI-DLC to park at its next safe point (`aidlc engine orchestrate park --person-asked`), the page says so, and once the agent stops the app types `/clear` and `/aidlc --resume`.
  - [x] **Given** the agent is working, **when** I pick Compact, **then** the same park request is sent and `/compact` follows when the agent stops.
  - [x] **Given** the agent is already idle, **then** the choice is typed at once, as today.
  - [x] Every new text goes through `t()` in `sv.json` and `en.json`.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Likely touches `src/main/sessionHandoff.js` (`isIdle`, `commandsFor`), `src/renderer/terminalControl.js` (`sendHandoff`), `src/renderer/AgentDialog.jsx` (`HandoffPage`) and their tests. A hard interrupt (Esc) mid-turn is left out: it can cut a file write short.
- **Dependencies:** US-0213, US-0026

---

**US-0040: The intent list puts open work first and orders the rest by when it really happened** ✅ Released in v0.2.14
- As a **developer opening a project**, in order to **find the work in flight without scrolling**, I would like **in-flight and parked intents at the top, and the finished ones newest first by their real creation time**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-11-22. "Sort: Date" orders by folder name, descending (`src/main/parsers/intents.js`, `b.dirName.localeCompare(a.dirName)`), and `sortIntents` (`src/renderer/IntentList.jsx`) keeps that order. Folder names carry only the day, so intents from the same day come out in reverse alphabetical order: `spec-kit-ideation` above `spec-kit-framework` above `release-0-2-11`, though `release-0-2-11` was made between them. The only in-flight intent, the parked `spec-kit-framework`, sits third, between finished ones. The real order is known: the `uuid` in `intents.json` is time-ordered (UUID v7), and each intent's last activity is read already (`activityAt`).
- **Acceptance Criteria:**
  - [x] **Given** sort by date, **then** intents in flight or parked come first, the active one at the top, then the finished ones, each group newest first by creation time (the `uuid`'s time, else the folder date).
  - [x] **Given** two intents from the same day, **then** the one made later comes first, whatever their names.
  - [x] **Given** an intent on disk but not in `intents.json` (no `uuid`), **then** it sorts by its folder date, after the same day's indexed intents.
  - [x] Sort by cost and by name are unchanged.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Likely touches `src/main/parsers/intents.js`, `sortIntents` in `src/renderer/IntentList.jsx` and their tests. Open question for the person: a separate "Last activity" sort is left out unless asked for.
- **Dependencies:** US-0510

---

**US-0041: "Wait until the AI-DLC step is done" shows only while a step really runs** ✅ Released in v0.2.14
- As a **developer updating the AI-DLC tool or pulling from GitHub**, in order to **use those buttons whenever no AI-DLC step runs**, I would like **the "Wait until the AI-DLC step is done, or park the work first" notice to show only while AI-DLC is working on a stage, and to go away by itself when it stops or is parked**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-22: the notice (`github.wait`) in Settings › Tools (`src/renderer/AidlcUpdate.jsx`) and the GitHub refresh panel (`src/renderer/RefreshPanel.jsx`) "never disappears, even when AI-DLC is not working", and the buttons stay disabled. Both use `isWorkflowRunning` (`src/renderer/workflowBusy.js`, US-0502 FR3.5, US-0504 FR4): an agent tab is busy, or anything under `intents/` changed in the last 5 minutes (`lastIntentChangeAt`, `src/renderer/useProject.js`). AI-DLC's hooks append a `HUMAN_TURN` entry to the active intent's audit shard on every message typed to the agent, also when the intent is parked or complete (the finished `261120-release-0-2-13` shard changed this way on 2026-11-22). So any chat with the agent keeps the window open, parking does not clear it, and a busy agent tab counts as an AI-DLC step even when it only answers a question.
- **Acceptance Criteria:**
  - [x] **Given** the active intent is complete or parked, **then** the notice does not show and the buttons are enabled, whatever the agent tab is doing.
  - [x] **Given** the active intent is in flight and the only recent changes under `intents/` are audit entries that are not stage work (`HUMAN_TURN` and similar) or the engine's runtime files, **then** those changes do not count as AI-DLC working.
  - [x] **Given** a stage is running (its state or artifacts change, or an agent tab is busy with the in-flight intent), **then** the notice shows as today, and it goes away by itself within a minute of the step stopping or the work being parked.
  - [x] **Given** the notice shows, **then** it says why (which intent and stage), so the person knows what to wait for or park.
  - [x] Every text goes through `t()` in `sv.json` and `en.json`.
  - [x] A test fails without the fix and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. Likely touches `src/renderer/workflowBusy.js`, `src/renderer/useProject.js` (what sets `lastIntentChangeAt`), possibly `src/main/watcher.js` (which changes it reports), `AidlcUpdate.jsx`, `RefreshPanel.jsx` and their tests.
- **Dependencies:** US-0502, US-0504, US-0510

---

**US-0042: The splash screen stays open long enough to be seen** ✅ Released in v0.2.14
- As a **developer starting the app**, in order to **see the splash instead of a flash**, I would like **the start-up splash to stay open longer**.
- **Epic:** EPIC-00
- **Priority:** Low
- **Complexity:** Small
- **Background:** Asked for 2026-11-22. The splash (`src/renderer/Splash.jsx`) stayed at least 0.9 s and at most 4 s, so on a fast start it only flashed.
- **Acceptance Criteria:**
  - [x] **Given** the app is ready at once, **then** the splash still stays open at least 2.5 s, then fades out.
  - [x] **Given** a slow start, **then** the splash leaves by 6 s at the latest.
  - [x] A test fails without the change and passes with it; the existing suite stays green.
- **Notes:** A code fix, built inside the v0.2.14 release intent (`fix/US-0042`).
- **Dependencies:** none

---

**US-0043: A cleaning pass: no ESLint warnings, simpler code** ✅ Released in v0.2.15
- As a **developer working on the app**, in order to **see real problems in the lint output instead of 30 familiar warnings**, I would like **a cleaning pass that clears the ESLint warnings and simplifies the code they point at, using the `/simplify` skill**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Medium
- **Background:** Asked for 2026-11-22 after the v0.2.14 release. `npx eslint .` (and CI's `verify` job) reports 30 warnings and 0 errors, nearly all `react-hooks/exhaustive-deps` on `useEffect`, `useCallback` and `useMemo`: missing dependencies (`load`, `t`, `bridge`, `terminal`, `project.projectId`, `onMeta`, `onActiveRecord`, `checkNow`, `now`, …) and complex expressions in dependency arrays. They sit in `App.jsx`, `CostRulesSection.jsx`, `FeaturesView.jsx`, `ModelProfilesSection.jsx`, `ProfileSwitchDialog.jsx`, `ProjectSettingsView.jsx`, `ProjectView.jsx`, `RefreshPanel.jsx`, `TerminalContext.jsx`, `TokenView.jsx`, `UpdateNotice.jsx`, `useFeatures.js` and `tests/renderer/EditorPanel.test.jsx`. Some hide real stale-closure bugs; others are effects that should run once and need a clearer shape.
- **Acceptance Criteria:**
  - [x] The `/simplify` skill is run over the code the warnings point at (and the files it touches), and its fixes are applied where they keep behaviour the same.
  - [x] Each warning is fixed for its cause: a stable callback (`useCallback`, a ref), a dependency added where the effect must rerun, an effect split or moved into an event handler, or a value extracted from a complex dependency expression. A rule is never switched off to silence a warning, and an `eslint-disable` line is used only with a comment that says why.
  - [x] `npx eslint .` reports 0 errors and 0 warnings, and CI keeps it that way (the lint step fails on warnings, `--max-warnings 0`).
  - [x] No behaviour changes: a test fails first wherever a warning hid a real bug (a stale value, a missed rerun), and the full suite, coverage (80%), the built-app end-to-end tests and Prettier stay green.
- **Notes:** A code chore, so it runs on the `quick-fix` plan. Built last in v0.2.15, after US-0508, because it touches the same files (`App.jsx`, `ProjectView.jsx`, `ProjectSettingsView.jsx`) and would otherwise clash with their branches.
- **Dependencies:** none

---

**US-0044: The intent view fits the window and its parts stay inside their frames** ✅ Released in v0.2.15
- As a **developer following an intent**, in order to **see all of the intent view without parts cut off or spilling out**, I would like **the intent view's rows, buttons and panels to fit the window and stay inside the LCARS frames**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-22 with two screenshots of the v0.2.14 app on the `spec-kit-framework` intent, after the US-0417 LCARS rework. The view is wider than the window: the story chips row, the tab row (Review and Files out of sight in a narrow window), the Units graph, the intent name, the "Unpark and resume" button and the "Read the review" button are cut off at the right edge. There is an empty band between the title bar and the chips row. The Review view's heading sits against the tab row. The left arm's Live tokens panel spills out of the arm's curve, with its chart below the frame.
- **Acceptance Criteria:**
  - [x] **Given** a window of any width the app allows, **then** the intent view has no horizontal overflow: the chips and the tabs wrap or scroll inside their own row, and the head's intent name and buttons stay fully visible.
  - [x] **Given** a wide Units graph, **then** it scrolls inside its own panel and does not widen the view.
  - [x] **Given** the intent view, **then** there is no empty band between the title bar and the chips row, and each view's heading has the usual space below the tab row.
  - [x] **Given** the left arm, **then** the Live tokens panel and its chart stay inside the arm's frame.
  - [x] A test fails without each change and passes with it; the existing suite, the built-app end-to-end tests and the LCARS look stay as they are.
- **Notes:** A code fix, so it runs on the `quick-fix` plan (`fix/US-0044`). Fix forward as the next patch release.
- **Dependencies:** US-0417 ✅

---

**US-0045: The agent dialog clears its compact, fresh-session and no-intent pages, and shows the newest message** ✅ Released in v0.2.15
- As a **developer answering the app's dialogs**, in order to **act on what is happening now**, I would like **the dialog to drop its compact, fresh-session and no-intent pages once they no longer apply, and to show a new message when it arrives instead of the last one in the queue**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-23: the dialogs still do not clear the compact / new session / no-intent pages, and when a new message comes in, the last message in the queue is shown, not the new one. US-0031 (v0.2.10) fixed the same symptom for the page the dialog was closed on; this case is still open.
- **Acceptance Criteria:**
  - [x] **Given** a compact, fresh-session or no-intent page in the dialog, **when** it no longer applies (it was picked, the session restarted, or an intent became active), **then** it leaves the dialog's queue.
  - [x] **Given** the dialog has earlier pages in its queue, **when** a new message arrives, **then** the dialog shows the new message; the earlier pages stay reachable with Previous/Next.
  - [x] A test fails without each change and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan (`fix/US-0045`).
- **Dependencies:** US-0031 ✅

---

**US-0046: The agent dialog names the project it comes from when several projects are open** ✅ Released in v0.2.15
- As a **developer with several projects open**, in order to **know which project is asking before I answer**, I would like **each agent dialog page to name the project it comes from**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-23: with several projects open, a dialog page does not say which project it comes from, so a question, gate, compact or fresh-session offer can be answered for the wrong project.
- **Acceptance Criteria:**
  - [x] **Given** two or more projects are open, **when** the agent dialog shows a page, **then** the page names the project it comes from (the project's name, as in the project list), in the LCARS look.
  - [x] **Given** the dialog's queue holds pages from different projects, **when** I page with Previous/Next, **then** each page shows its own project.
  - [x] **Given** only one project is open, **then** the dialog looks as it does now, without a project name.
  - [x] The project name goes through `t()` with an ICU placeholder, with the same key in `sv.json` and `en.json`.
  - [x] A test fails without each change and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan (`fix/US-0046`).
- **Dependencies:** US-0031 ✅

**US-0047: A temporary file that is gone does not stop the planning sync** ✅ Released in v0.3.0
- As a **developer**, in order to **have my app files synced without help**, I would like **the sync to ignore temporary files and to carry on when a waiting file no longer exists**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-24: five changes stayed in the planning sync and Push now did not clear them. One was a temporary file of the atomic write (`.<name>.<uuid>.tmp`) that was gone. `git add` fails on a path that is neither on disk nor in the worktree, so every cycle failed and the other four files waited with it.
- **Acceptance Criteria:**
  - [x] **Given** a temporary file of the atomic write under `.thadeus/`, **then** it is never recorded as a waiting change.
  - [x] **Given** a waiting file that is neither on disk nor at the target, **when** a cycle runs, **then** the other files are pushed and that entry is cleared.
  - [x] **Given** a record that already holds such an entry, **then** the next cycle clears it without help.
  - [x] A test fails without each change and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan (`fix/US-0047`).
- **Dependencies:** US-0609 ✅

**US-0048: The Spec Kit views show the right count and tags, and nothing is squeezed** ✅ Released in v0.3.0
- As a **developer**, in order to **trust and read the Spec Kit views**, I would like **them to show the right feature count and hook modes, with room around every part**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Found 2026-11-25 when the Spec Kit views were looked at in the built app (Build and Test of EPIC-14, faults L1–L6 in its `test-results.md`). jsdom cannot show layout, so the suite did not catch them.
- **Acceptance Criteria:**
  - [x] **Given** a Spec Kit project with two features, **then** the foot of the left arm says "2 features", and it follows when a feature is added or removed (L1).
  - [x] **Given** mandatory, optional and turned-off hooks in Configuration › Spec Kit, **then** each mode's tag has its own colour (L2).
  - [x] **Given** a feature with a long name in the Specs list, **then** its number and its Active tag each stay on one line (L3).
  - [x] **Given** the Specs view, **then** there is a gap below Commands and below the next command (L4).
  - [x] **Given** the first-open choice at 1280 and 1920, **then** the two options stand side by side (L5).
  - [x] **Given** a disabled accent button in Configuration, **then** it has the disabled look of the other buttons (L6).
  - [x] A test fails without each change and passes with it, layout ones in the built app; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan (`fix/US-0048`). L6 affects every accent button in Configuration.
- **Dependencies:** US-1402 ✅, US-1404 ✅, US-1406 ✅, US-1407 ✅

**US-0049: The menu item Github is called Version control** ✅ Released in v0.3.0
- As a **developer**, in order to **find the view whichever platform my project is on**, I would like **the menu item to be called Version control**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Asked for 2026-11-25, before v0.3.0. The view also covers GitLab and Bitbucket.
- **Acceptance Criteria:**
  - [x] **Given** the left arm, the view's heading and the View menu, **then** they say "Version control".
  - [x] **Given** the app in Swedish, **then** it says "Version control" there too: the Swedish word does not fit the arm on one line (the person's call).
  - [x] A test fails without the change and passes with it; the existing suite stays green.
- **Notes:** Made directly, without an AI-DLC workflow, at the person's request (`fix/US-0049`).
- **Dependencies:** none

**US-0050: Every view is audited for motion, and elements that lack animation get it** ✅ Released in v0.3.1
- As a **developer who lives in the console**, in order to **see what changed and feel the same living console everywhere**, I would like **every view gone through for motion, and animations added to the elements that lack them**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Medium
- **Background:** Asked for 2026-11-25. US-0402 and US-0417 gave the app its motion language, and the shared entrance (`useEntrance` in `Lcars.jsx`) runs each time a view is entered. But it moves only the pieces with an `lcars-e-*` class, and nearly all of those are the shared ones in `Lcars.jsx` (frames, elbows, section headings, readout tables, meters). Most views' own elements, such as the rows in the intent list, the timeline, Plans, Machines and the Spec Kit features, have none and simply appear. US-0402 also left the tab transitions unbuilt.
- **Acceptance Criteria:**
  - [x] **Audit first:** every view, dialog and panel, AI-DLC and Spec Kit, is listed with its elements and what moves today: on entering, on switching tab, on fold and unfold, when a row arrives, changes or leaves, on hover and focus, and while loading. Each gap is marked "add" or "leave still", with the reason. The person approves the list before any code.
  - [x] **Given** any view in the list marked "add", **when** I enter it, **then** its marked elements join the one shared entrance sequence.
  - [x] **Given** tabs inside a view (Pipeline, Timeline, Units, Files, Cost and the like), **when** I switch, **then** the content changes with a short slide or fade of 150–250 ms (left over from US-0402).
  - [x] **Given** a live change (a new row, a changed status, a new count), **then** the changed element shows it once, and nothing else on the screen moves.
  - [x] **Given** an update that changes nothing on the screen, **then** nothing animates again, and no list replays its entrance.
  - [x] Motion comes from the shared keyframes and classes in `theme.css`; a new one is added there once, not per view.
  - [x] Reduced gives static effects and Off no motion, as the animations setting does everywhere. Nothing flashes more than 3 times per second, only transform, opacity, `filter` and `box-shadow` animate, and no animation blocks a click or moves focus.
  - [x] The app stays at 60 fps with a project of 25 intents and 2 000 timeline events.
  - [x] A test fails without each added animation and passes with it, the ones that depend on layout in the built app; the existing suite stays green.
- **Notes:** The pipeline's stage cards are US-0412, in the same release: the audit lists them but leaves them to that story. If the approved list grows past a fix, the story moves to EPIC-04 (the project's rule).
- **Dependencies:** US-0402 ✅, US-0417 ✅

**US-0051: The Edit button in Configuration › Spec Kit does not touch the constitution panel** ✅ Released in v0.3.1
- As a **developer**, in order to **read the constitution without a button crowding it**, I would like **a gap between the Edit button and the panel**.
- **Epic:** EPIC-00
- **Priority:** Low
- **Complexity:** Small
- **Background:** Found in v0.3.0, added 2026-11-25 at the person's request. jsdom cannot show layout, so the suite did not catch it.
- **Acceptance Criteria:**
  - [x] **Given** Configuration › Spec Kit with a constitution, at 1280 and 1920, **then** there is a gap between the Edit button and the panel.
  - [x] A test in the built app fails without the change and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan (`fix/US-0051`).
- **Dependencies:** US-1404 ✅, US-0048 ✅

**US-0052: The tests of the agents working now and of the token detail pass every time** ✅ Released in v0.3.1
- As a **developer**, in order to **trust a red test**, I would like **the tests of the agents working now and of the token detail not to depend on timing**.
- **Epic:** EPIC-00
- **Priority:** Low
- **Complexity:** Small
- **Background:** Found in v0.3.0, added 2026-11-25 at the person's request. `ConfigView.test.jsx`, "lists the agents working now …", failed once locally: the fake timer moved before the view had started its interval. Widened 2026-11-25 at the person's request: `TokenDetail.test.jsx`, "click or Enter on the small view opens the detail …", failed in two full local runs of US-0513, the second time over its 5 s limit (the first error was not kept). Alone it takes about 0.8 s, on `main` too; the machine's load average was near 10.
- **Acceptance Criteria:**
  - [x] **Given** the test, **when** it moves the clock, **then** the view's interval has started.
  - [x] It passes 50 times in a row, and still fails when the counter does not update.
  - [x] **Given** the token detail test, **when** the full suite runs on a loaded machine, **then** it stays within its limit, and the limit is not raised to get there. It passes 50 times in a row, and still fails when focus does not come back.
- **Notes:** Only the test changes, unless the cause turns out to be in the view. It runs on the `quick-fix` plan (`fix/US-0052`).
- **Dependencies:** none

**US-0053: The planning sync shows only what is really waiting, and pushes it after a branch switch too** ✅ Released in v0.3.1
- As a **developer**, in order to **trust what the planning sync says is waiting**, I would like **it to clear what is already on the target, and to push its own commit also when I have left `main`**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-25 with ten changes shown as waiting. Two faults in `src/main/planningSync.js`:
  - A change the app had recorded was committed and pushed outside the app (`05f124f`). `commitIn` then found nothing to commit, so the entries stayed pending (six of the ten were such files). They joined the app's next commit, which named their stories without holding any change to them (`011b158`).
  - The app committed on `main`, and the checkout moved to a story branch before the push. `sourcesOf` looks at the target only while it is checked out, so the commit was never pushed. `pushStep` then reads "nothing is ahead of origin" and drops the committed entries, though `main` is ahead.
- **Acceptance Criteria:**
  - [x] **Given** a recorded change whose text is already on the target, **when** a cycle runs, **then** its entry is cleared, and no later commit names its stories.
  - [x] **Given** the app's commit on local `main` and a checkout on another branch, **when** a cycle runs, **then** the commit is pushed, and the entries stay until it is on origin.
  - [x] **Given** local `main` also holds the person's own commits, **then** they are treated the same as when `main` is checked out.
  - [x] **Given** a record that already holds such entries, **then** the next cycle clears them without help.
  - [x] A test fails without each change and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan (`fix/US-0053`).
- **Dependencies:** US-0038 ✅, US-0608 ✅

**US-0054: Agent progress shows only agents that are there, each with its own task** ✅ Released in v0.3.1
- As a **developer**, in order to **trust the Agent progress list**, I would like **an agent that is long gone to drop off, and each agent to show the task it was given**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-11-26 with a screenshot. Two faults in `src/shared/agentActivity.js`:
  - A web-fetch agent stayed listed as idle, "seen 963 min ago". A row goes only on its agent's end event, and that event never came.
  - The developer building US-0051 and US-0053 showed US-0412's task, "Build the LCARS pipeline cards". Each launch queues its task until the launch call ends, and a launch refused by auto mode never ends. The next agent of the same type took the oldest queued task.
- **Acceptance Criteria:**
  - [x] **Given** an agent row with no event for 10 minutes, **then** it is no longer listed.
  - [x] **Given** a refused launch followed by a launch of the same agent type, **when** the agent starts, **then** its row shows the second launch's task.
  - [x] A test fails without each change and passes with it; the existing suite stays green.
- **Notes:** A code fix, so it runs on the `quick-fix` plan. A queued task that no agent takes within about a minute is dropped. Both limits carry a `ponytail:` comment.
- **Dependencies:** US-0030 ✅, US-0214 ✅

**US-0055: An action that failed to replay is kept after a real planning commit** ✅ Released in v0.3.2
- As a **developer**, in order to **not lose a planning change without notice**, I would like **the planning sync to keep an action that failed in the replay waiting, also when the same cycle made a real commit**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Found 2026-11-26 during US-0053. In `replayStep` (`src/main/planningSync.js`), the "nothing to commit" path leaves out the actions that failed or clashed in the replay, but the path after a real commit still marks every action in the cycle as committed, failed ones included. `pushStep` then drops them after the push, so the change is lost.
- **Acceptance Criteria:**
  - [x] **Given** a cycle where one action replays and another fails, **when** the commit is made, **then** only the replayed action is marked committed, and the failed one stays waiting with its reason.
  - [x] **Given** that cycle, **when** the push has gone through, **then** the failed action is still shown as waiting.
  - [x] An action that clashed in the replay is handled the same way.
- **Dependencies:** US-0053

**US-0056: The planning sync never commits a file in the middle of a merge** ✅ Released in v0.3.2
- As a **developer**, in order to **merge `main` into a story branch while the app is open without breaking `main`**, I would like **the planning sync to wait while a merge or rebase is in progress, and to never record a file that holds conflict markers**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Found 2026-11-26 during US-1301. `main` was merged into `feat/US-1301`, and `docs/FEATURES.md` conflicted. Two seconds later the planning sync read the file with its conflict markers as a change to the feature docs. It committed and pushed that text to `main` as `f56b8f7 docs: update the feature docs`, and then put its own copy of the EPIC-13 row back on the branch, so the row stood there twice. `src/main/planningSync.js` checks for neither `MERGE_HEAD` (or a rebase in progress) nor conflict markers. `main` was fixed by hand.
- **Acceptance Criteria:**
  - [x] **Given** a merge, rebase or cherry-pick in progress in the checkout, **when** a planning cycle runs, **then** it records, commits and pushes nothing, and it says it waits for the merge.
  - [x] **Given** a planning file whose text holds a line starting with `<<<<<<<`, `=======` or `>>>>>>>`, **then** it is never recorded or committed, and the app names the file.
  - [x] **Given** the merge is finished, **then** the next cycle runs as before, and the story's file is not changed back.
- **Dependencies:** US-0053, US-0608


**US-0057: The frame-timing check in the built-app tests gives the same answer on a slow machine** ✅ Released in v0.3.38
- As a **developer releasing the app**, in order to **not have a release stopped by a slow CI machine**, I would like **the US-0050 (b) frame-timing check to measure in a way that a single slow run cannot fail, while still catching a real slowdown**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Found 2026-11-27 while releasing v0.3.3. `tests/e2e/motion.spec.js` (US-0050 (b)) takes the p95 of one ~150-frame run and fails above 20 ms. On GitHub's macOS machines the p95 was 16.7–18.8 ms in the PR runs, but 21.1 and then 20.4 ms in the `v0.3.3` tag's run, on the same files that passed on the release PR. The `build-mac` job was re-run to get the release out. The check sits too close to its limit to be trusted.
- **Acceptance Criteria:**
  - [x] **Given** the check runs, **then** it measures three runs and compares their median p95 with the limit, so one slow run alone does not fail it.
  - [x] The 20 ms limit stays as it is.
  - [x] **Given** a real slowdown (the median p95 of the three runs is over 20 ms), **then** the check still fails, and the log shows each run's p95.
- **Dependencies:** US-0050, US-0608

**US-0058: Agent activity from opencode sessions shows in Cost, Velocity, Activity and Astrometrics** ✅ Released in v0.3.32
- As a **developer who runs agents in opencode**, in order to **see all my agent work, not only Claude Code's**, I would like **activity from opencode sessions to be picked up and shown in Cost, Velocity, Activity and Astrometrics, the same as Claude Code sessions**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-28: "we are NOT picking up agent activity from opencode sessions. Not in Cost, velocity, activity or astrometrics." The cause and fix are recorded in Notes.
- **Acceptance Criteria:**
  - [x] The cause is found and written down in this story's Notes before the fix.
  - [x] **Given** an agent works in an opencode session, **then** its activity shows in the Activity view, the same as a Claude Code session's.
  - [x] **Given** that opencode session uses tokens, **then** they are counted in Cost and Velocity.
  - [x] **Given** that opencode session, **then** it shows in Astrometrics.
  - [x] A failing test shows the missing opencode activity before the fix, and passes after it.
- **Notes:** Cause (found 2026-11-28, opencode 2.1.4): opencode 2 runs plugins inside a shared `opencode serve` process that it starts on its own. The TUI only connects to it, so the plugin never sees `THADEUS_SESSION_DIR` and stays silent. AI-DLC has no opencode ledger writer either. Cost reads opencode's own database `~/.local/share/opencode/opencode.db` read-only (`src/main/opencodeDb.js`), attributing messages to the intent whose audit was active when recorded (`src/main/parsers/opencodeUsage.js`). Velocity continues to read the audit and Git. Activity and Astrometrics map the database's persisted assistant/tool timeline into text-free shared Activity events and supported project-relative Pulse touches; project close removes imported rows and deduplication state. Regression tests cover timestamp mapping, privacy, project scoping and close-during-refresh. The failing-test criterion is covered by mapper and IPC/store regressions; the full Build and Test suite passed. The timing-test reliability follow-up is recorded in this intent's `construction/build-and-test/test-results.md`.
- **Dependencies:** US-0506, US-0214

**US-0059: A story added to a release from a story branch shows in the release list** ✅ Released in v0.3.40
- As a **developer planning a release while a story branch is checked out**, in order to **see what goes into the release**, I would like **a story I pick in a planned release's "Add story…" list to show in that release right away**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small (to be confirmed by the investigation)
- **Background:** Reported 2026-11-28 with a screenshot: picking a story in "Add story…" under the planned release v0.3.32 has no visible effect; the release still says "0 stories". The project was on the story branch `feat/US-0906`. A first look: the pick is saved. The app wrote US-0058 into `docs/releases/0.3.32.md`, marked it "for v0.3.32" and committed it straight to `main` (`b2a262c`, US-0032). But the branch's working tree has neither the plan nor the change, and the release list reads from it, so nothing shows. The commit subject also names the story twice ("plan US-0058, US-0058 for v0.3.32"). The picker is `releases-add-story` in `src/renderer/FeaturesView.jsx`.
- **Acceptance Criteria:**
  - [x] The cause is confirmed and written down in this story's Notes before the fix.
  - [x] **Given** a story branch is checked out, **when** I pick a story in "Add story…", **then** the story shows in that release and its count goes up, the same as on `main`.
  - [x] The change still reaches `main` once, as today, and the story branch's pull request does not undo it.
  - [x] The app's commit names each story once.
  - [x] A failing test shows the missing story before the fix, and passes after it.
- **Notes:** Cause (confirmed 2026-12-03): on a story branch the release list reads the docs at `origin/main` (US-0609), and the pick waits in the app's queue for up to 30 s before it is committed and pushed there, so the list showed the old plan. The fix keeps the texts the waiting action wrote and shows them over the `origin/main` read until that file changes there (`previewText`, `previewList` in `src/main/planningSync.js`). The commit subject now names each story once (`subjectOf`). US-0060: `mergeIntents` now lists a folder with no row only when it holds `aidlc-state.md`. This is the quick fix for the reported case. US-0610 later replaces the read side for every planning change; it refers to this story and does not repeat it.
- **Dependencies:** US-0605, US-0032, US-0609

**US-0060: An intent whose record lives on another branch is not shown as "Missing in intents.json"** ✅ Released in v0.3.40
- As a **developer with an intent parked on another branch**, in order to **trust the intent list**, I would like **a folder that holds only the files git ignores to show as an intent on another branch, or not at all, instead of as a broken intent**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-11-28 with a screenshot: the intent list shows "release-034 · UNKNOWN STATUS · 0/0 · MISSING IN INTENTS.JSON". The intent's record and its row in `intents.json` are committed on `feat/US-0906` only. The checkout was on another branch, so only the ignored engine files stayed in `aidlc/spaces/default/intents/261127-release-034/` (`.aidlc-engine/`, `runtime-graph.json`). `mergeIntents` in `src/main/parsers/intents.js` treats every folder on disk that has no row as `missingInIndex`. The tag is in `src/renderer/IntentList.jsx`.
- **Acceptance Criteria:**
  - [x] **Given** an intent folder holds no `aidlc-state.md` and only files git ignores, **when** the intent list loads, **then** it does not show "Missing in intents.json". It shows the intent as on another branch, naming the branch when git can tell, or leaves it out.
  - [x] A folder with a state file but no row in `intents.json` still shows "Missing in intents.json".
  - [x] A failing test shows the wrong tag before the fix, and passes after it.
- **Dependencies:** US-0102

**US-0061: Astrometrics shows opencode 2 tool activity** ✅ Released in v0.3.33 (first tagged v0.3.4)
- As a **developer running opencode**, in order to **see what the agent touches**, I would like **Astrometrics to light up the files opencode 2 reads and writes**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-29: after US-0058, Astrometrics still shows no opencode activity. opencode 2 no longer fills the `part` table; each tool call is an item `{type:'tool', id, name, time:{created, ran, completed}, state:{status, input}}` in `session_message.data.content[]`. `opencodeActivityEvents` in `src/main/opencodeActivity.js` only read tool calls from `part`, so no tool event ever reached the pulse. opencode's `patch` tool (file paths inside `patchText`) was not known to `pulsePaths`.
- **Acceptance Criteria:**
  - [x] **Given** an opencode 2 assistant message whose `content` holds a finished tool item, **when** activity is read, **then** it gives `toolStart` and `toolEnd` events with the tool's project-relative paths.
  - [x] A tool that is still running is skipped, and tool input never leaves the event.
  - [x] A `patch` tool's added, updated and deleted files show as writes.
  - [x] Tool calls stored in `part` by older opencode still work.
  - [x] A failing test shows the missing events before the fix, and passes after it.
- **Dependencies:** US-0058

**US-0062: The Releases view lists versions by number, newest first** ✅ Released in v0.3.38
- As a **developer reading the Releases view**, in order to **see the newest release at the top**, I would like **releases sorted by their version numbers, not as text**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Found 2026-11-29 while re-shipping v0.3.4 as v0.3.33 (#181). `listReleases` in `src/main/parsers/releases.js` sorts labels with `byReleaseLabelDesc` (`b.localeCompare(a)`, from US-0419, so v0.3.31 sat above v0.3.3). As text, v0.3.4 sorts above v0.3.33 and v0.3.37. The same file already has a numeric `byVersionDesc`.
- **Acceptance Criteria:**
  - [x] **Given** releases v0.3.3, v0.3.4, v0.3.32 and v0.3.33, **when** the Releases view loads, **then** they are listed v0.3.33, v0.3.32, v0.3.4, v0.3.3.
  - [x] A minor or major release (v0.4.0, v1.0.0) still sorts above every v0.3.x.
  - [x] A failing test shows the text order before the fix, and passes after it.
- **Dependencies:** US-0419

**US-0063: Astrometrics keeps one ring size and fits the window** ✅ Released in v0.3.34
- As a **developer watching Astrometrics**, in order to **read the ring without it jumping or being cut off**, I would like **the ring to keep its size and everything under it to stay inside the window**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-29. `fit()` in `src/renderer/PulseView.jsx` (US-0419) sizes the stage from the space above the terminal footbar, minus the `.pulse-foot` strip. The harness legend added by US-0420 sits under the stage but is not subtracted, so when it wraps the content runs past the window. The foot strip only shows once there are touches, so the stage height, and with it the ring (`fitRing` uses min(w, h)), changes when it appears.
- **Acceptance Criteria:**
  - [x] **Given** the harness legend and the foot strip under the stage, **when** the stage is sized, **then** their heights and margins are subtracted, so nothing goes past the bottom of the window.
  - [x] **Given** no touches yet, **when** the first touch arrives and the foot strip shows, **then** the stage height does not change.
  - [x] A failing test shows the overflow before the fix, and passes after it.
- **Dependencies:** US-0419, US-0420

**US-0064: Agent progress does not list old opencode sessions** ✅ Released in v0.3.35
- As a **developer reading Agent progress**, in order to **see only the chats that are running now**, I would like **finished opencode sessions from days ago to stay off the list**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-30 (screenshot: ten "Main · opencode" rows, idle, "seen 23656 min ago"). Since US-0058, `ingestActivity` in `src/main/agentEvents.js` folds every tool event from opencode's database into the activity state, old sessions included. `activityRows` in `src/shared/agentActivity.js` drops agent rows after `GONE_MS`, but never a main row. A main row only goes when its tab closes (`dropSession`), and a session read from the database has no tab. So every opencode session ever stored for the project shows as an idle main row.
- **Acceptance Criteria:**
  - [x] **Given** an opencode session read from the database whose last event is older than `GONE_MS`, **when** Agent progress loads, **then** it has no row.
  - [x] **Given** an opencode session read from the database with an event inside `GONE_MS`, **when** Agent progress loads, **then** its main row shows as today.
  - [x] A main chat in an open agent tab keeps its row however long it is idle.
  - [x] A failing test shows the old rows before the fix, and passes after it.
- **Dependencies:** US-0058, US-0214

**US-0065: Waterfall cost track shows the cost of the intent it belongs to** ✅ Released in v0.3.35
- As a **developer reading the Waterfall**, in order to **see what this intent cost**, I would like **the cost track to use this intent's readings, not another intent's**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Found in the v0.3.35 audit (2026-11-30). `costTotal` in `src/renderer/Waterfall.jsx` takes `Object.values(cost.perIntent)[0]`, the first intent in the map, so the track can end at another intent's total. Part of US-0305's cost criterion.
- **Acceptance Criteria:**
  - [x] **Given** cost readings for two intents, **when** I open the Waterfall of the second, **then** the cost track ends at the second intent's total from the Cost tab, within one cent.
  - [x] **Given** no readings for this intent, **then** the cost track is empty, not another intent's.
  - [x] A failing test shows the wrong total before the fix, and passes after it.
- **Dependencies:** US-0305

**US-0066: Plan designer skips several stages in one line, and the dashed state clears** ✅ Released in v0.3.35
- As a **developer changing a running plan in the designer**, in order to **skip two stages with one command**, I would like **one `--skip a,b` line in the agent tab, and the dashed stages to clear once AI-DLC has taken the change**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Found in the v0.3.35 audit (2026-11-30). `skipStages([slug])` in `src/renderer/PlanDesigner.jsx` runs once per toggle, so two toggles type `/aidlc --skip a/aidlc --skip b`. The dashed state waits for a `RECOMPOSED` signal tied to `scopes/` file changes, which `--skip` does not cause, so it never clears. US-0907 criterion 3.
- **Acceptance Criteria:**
  - [x] **Given** the active intent is in flight, **when** I toggle two stages off, **then** the agent tab holds one line `<command> --skip a,b`, not submitted.
  - [x] **Given** the skip is recorded in the intent's state, **then** the stages stop showing dashed.
  - [x] A failing test shows the joined lines before the fix, and passes after it.
- **Dependencies:** US-0907

**US-0067: Planning sync leaves edits on a branch without a story alone** ✅ Released in v0.3.36
- As a **developer editing feature docs on a `docs/`, `chore/` or `release/` branch**, in order to **ship those edits in that branch's own pull request**, I would like **the planning sync not to queue them for `main` as well**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-30 (Planning Sync panel: four "changed on the target as well" conflicts on `FEATURES.md` and three epic files). `recordStep` in `src/main/planningSync.js` treats every branch that is not the target as a story branch (US-0608 FR3.2). A branch name with no story id has no own stories, so every changed block counts as another story's. It is queued for the target and also travels in the branch's pull request. After a squash merge the queued text is not in the target's history, so it shows as a conflict.
- **Acceptance Criteria:**
  - [x] **Given** a branch whose name holds no story id, **when** a feature doc changes there, **then** nothing is recorded and the file stays as written.
  - [x] **Given** a story branch, **when** another story's block changes, **then** it is still recorded for the target, as today.
  - [x] A failing test shows the change queued before the fix, and passes after it.
- **Dependencies:** US-0608

**US-0068: Planning sync drops conflicts the target has already moved past** ✅ Released in v0.3.36
- As a **developer using the Planning Sync panel**, in order to **see only conflicts that still need me**, I would like **a queued change to drop by itself once the target has a newer version of every story block it touched**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-30 (Planning Sync panel: five conflicts on `FEATURES.md`, two epic files, an empty change on `epic-09` and the v0.3.36 release plan, all older than `main`). `replayStep` in `src/main/planningSync.js` never looks at a conflict again, and `olderCopy` only drops a change whose whole file matches a recent commit. A file where another story moved on since the change was queued never matches, so the conflict stays until it is cleared by hand.
- **Acceptance Criteria:**
  - [x] **Given** a queued change, **when** every story block it changes is either an older copy on the target, unchanged in substance, or changed on the target after the change was queued, **then** it is dropped on the next sync, also when it is already a conflict.
  - [x] **Given** a queued change with a story block the target has not moved past, **then** it stays a conflict, as today.
  - [x] A failing test shows the conflict staying before the fix, and passes after it.
- **Dependencies:** US-0036, US-0067

**US-0069: Push now also pushes the app's files** ✅ Released in v0.3.36 (intent `261130-push-now-app-files`)
- As a **developer using the push list**, in order to **clear every waiting file with one click**, I would like **Push now to also commit and push the app's own files under `.thadeus/`**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-30 (push list: one `.thadeus/usage/` file stayed after Push now, and nothing happened). The `features:pushPlanning` handler in `src/main/ipc.js` runs only Planning Sync, which leaves out the app's files (`kind === 'thadeus'`). Those are pushed by the app-file sync, which runs only when the app is idle or on its interval.
- **Acceptance Criteria:**
  - [x] **Given** app files waiting to be pushed, **when** Push now is pressed, **then** the app-file sync runs at once, also when the app is busy.
  - [x] **Given** Push now, **then** Planning Sync runs as today.
  - [x] A failing test shows the app-file sync not running before the fix, and passes after it.
- **Dependencies:** US-0036

**US-0070: The app-file sync skips folders** ✅ Released in v0.3.36
- As a **developer using the push list**, in order to **see the app's waiting files leave the list once they are pushed**, I would like **the app-file sync to ignore folders instead of stopping on them**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-11-30 (push list: the same 17 app files stay after Push now). The watcher in `watchThadeus` (`src/main/thadeusSync.js`) records the folder `.thadeus/usage` when it is created. `readOrNull` only expects a missing file, so reading the folder fails with `EISDIR`, the whole sync stops, and no waiting entry is ever cleared.
- **Acceptance Criteria:**
  - [x] **Given** a folder waiting in the list, **when** the app-file sync runs, **then** the folder is dropped and the other files are pushed and cleared.
  - [x] **Given** a new folder under `.thadeus/`, **then** the watcher does not record it.
  - [x] A failing test shows the sync stopping on a folder before the fix, and passes after it.
- **Dependencies:** US-0609, US-0069

**US-0071: The pulsing glows no longer drop frames on a slow machine** ✅ Released in v0.3.38 (tagged v0.3.37, not published)
- As a **developer releasing the app**, in order to **keep the app smooth on slower Macs and have the release checks pass**, I would like **the busy, attention and current-dot glows to pulse without repainting the screen every frame**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Fault in:** v0.3.36
- **Background:** Found 2026-12-01 while releasing v0.3.37. The `build-mac` job failed the US-0050 (b) frame-timing check twice (p95 33 ms, limit 20 ms), on the same machine image that passed v0.3.36 at 17.7 ms. With the CPU slowed six times locally, v0.3.36 fails the same way, so the code did not regress: the CI Mac got slower. The cause is the endless glow animations (`lcars-breathe`, `lcars-attn`, `lcars-dot`): they animate `box-shadow`, which repaints on the main thread every frame. With those glows switched off, the slowed run passes (19 ms).
- **Acceptance Criteria:**
  - [x] **Given** a glow that pulses without end, **then** it animates only opacity, never `box-shadow`, and looks the same as before.
  - [x] **Given** motion is reduced or off, **then** the glows show the same still look as before.
  - [x] **Given** the CPU slowed six times, **when** the US-0050 (b) check runs, **then** its p95 is at or under 20 ms.
  - [x] A failing test shows a `box-shadow` animation on an endless glow before the fix, and passes after it.
- **Dependencies:** US-0050

**US-0072: The CPU 6× frame check reports on the CI Mac runner instead of stopping the release** ✅ Released in v0.3.38
- As a **developer releasing the app**, in order to **not have a release stopped by GitHub's slow Mac runner**, I would like **the CPU 6× run of the US-0050 (b) frame check to log its result on the CI Mac runner without failing the build, while CPU 1× keeps the 20 ms limit everywhere**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Found 2026-12-01 on the v0.3.38 release PR (#213). `build-mac` failed the CPU 6× check after US-0057: the three runs' p95 were 33.8, 18.7 and 25.3 ms (median 25.3 ms). CPU 1× passed with a median of 18.7 ms. v0.3.37 was never published for the same reason.
- **Acceptance Criteria:**
  - [x] **Given** the check runs on CI on macOS, **then** the CPU 6× run logs each run's p95 and the median, and does not fail the build when the median is over 20 ms.
  - [x] **Given** the check runs anywhere else (Linux CI, or locally), **then** CPU 6× still fails when the median p95 is over 20 ms.
  - [x] CPU 1× keeps the 20 ms limit everywhere, including the CI Mac runner.
- **Dependencies:** US-0057, US-0071

**US-0073: The Astrometrics ring is not clipped by the frame when moved, and it can be moved at 100 %** ✅ Released in v0.3.40
- As a **developer looking at Astrometrics**, in order to **see the whole ring wherever I move it**, I would like **the ring to reach up to the frame line without being cut off, and to be able to drag it at 100 % (1:1) too**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-12-03. The focus select sat in its own row above the canvas, so the top of a moved ring was cut off under the LCARS frame edge. Panning only worked once zoomed in.
- **Acceptance Criteria:**
  - [x] **Given** the Astrometrics view, **then** the focus select and the zoom pills lie over the stage's top-right corner on a black background, and the canvas reaches up to the frame line.
  - [x] **Given** zoom is 100 %, **when** I drag empty space, **then** the ring moves; its centre stays inside the stage.
  - [x] **Given** a moved ring, **when** I press the 1:1 pill or the 0 key, **then** it returns to the centre.
- **Dependencies:** US-0421

**US-0074: A machine label no longer turns red when the app saves its own usage file** 📋 Planned
- As a **developer watching the activity views**, in order to **trust that red means something was really deleted**, I would like **the app's own temporary save files to be left out of the file activity**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-12-03. `writeAtomic` writes a `.<name>.<uuid>.tmp` file into `.thadeus/usage/` and renames it over the real file. `watchProjectFiles` (`src/main/watcher.js`) reports each temp file's disappearance as a delete, so the machine label shows red on every save.
- **Acceptance Criteria:**
  - [ ] **Given** the app saves a file through `writeAtomic`, **when** the temp file is created and renamed away, **then** `watchProjectFiles` reports no write or delete for the `.*.tmp` file.
  - [ ] **Given** the real file is replaced, **then** it is still reported as a write.
  - [ ] **Given** a person's own file named like `notes.tmp` (no leading dot), **then** it is still reported.
  - [ ] **Given** the app saves its own usage file, **then** the machine label in the activity views does not turn red.
- **Dependencies:** US-0418

**US-0075: The session journal is checked by an end-to-end test in the built app** ✅ Released in v0.4.0
- As a **developer shipping the session journal**, in order to **not owe a hand check for it at every release**, I would like **a test that drives the built app and reads the journal it writes**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-12-04. US-1501 left a live hand check open: start an agent, send two prompts, read `.thadeus/journal/<session>.jsonl`. `tests/e2e/sessionJournal.spec.js` now does this with a stand-in agent that sends its events through the real hook script.
- **Acceptance Criteria:**
  - [x] **Given** the built app and a stand-in agent that sends two prompts, **then** one `claude-<session>.jsonl` file holds turns 1 and 2, each with a prompt and a stop that carry the git head, branch and dirty flag.
  - [x] **Given** the second prompt starts with `/review`, **then** its line has `command: "/review"` and the first prompt's line has no command.
  - [x] **Given** the prompts contain a secret word, **then** the journal file does not contain it.
- **Dependencies:** US-1501, US-0608

**US-0076: The `.thadeus` sync watcher test no longer fails at random** ✅ Released in v0.4.0
- As a **developer running the suite**, in order to **trust a red run**, I would like **the watcher test for a new file under `.thadeus/` to pass every time**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-12-04. About one run in six failed. The test wrote its file in the first moments after the watcher said it was ready, and on macOS the watcher can miss changes in that window. The app's code is not at fault. The test now waits until the watcher reports a warm-up file before it writes the real one.
- **Acceptance Criteria:**
  - [x] **Given** the test file `tests/main/thadeusSync.test.js`, **when** it runs 15 times in a row, **then** it passes every time.
- **Dependencies:** US-0070

**US-0079: The app no longer keeps two cores busy** ✅ Released in v0.4.1
- As a **developer with THADEUS open next to opencode**, in order to **keep my machine responsive**, I would like **the app to stay idle when nothing new happens**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-12-04: the app's main process sat at about 200% CPU and 4.8 GB. Every 10 s it reads this project's opencode activity (23,933 events); the dedupe set holds 20,000 keys, so oldest-first batches evicted each key before it was seen again and every event came back as new on every refresh, through activity, touches and the session journal (opencode journals refilled to 5 MB). The `.thadeus` sync also queued the git-ignored journal files on every line, so they waited in Planning sync forever.
- **Acceptance Criteria:**
  - [x] **Given** an opencode history longer than the dedupe set, **when** activity refreshes again, **then** no event already taken in is taken in again.
  - [x] **Given** a journal line is written, **then** the `.thadeus` sync neither watches nor queues `.thadeus/journal/`, and journal entries an earlier version queued are dropped.
- **Dependencies:** US-0058, US-0609, US-1501

**US-0077: The Astrometrics ring stays live on Linux** ✅ Released in v0.4.1 (intent `261204-astrometrics-ring-linux-2`)
- As a **developer watching Astrometrics on a Linux machine**, in order to **see agent file activity after installing v0.4.0**, I would like **the ring to light up again as it did before**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-12-04. On Linux the project file watcher (`watchProjectFiles`, `src/main/watcher.js`) uses chokidar's `fs.watch` (inotify), which is not recursive and has a per-user watch limit. File changes made outside an agent turn are missed, so no file marks reach the Pulse store and the Astrometrics ring stays dark. macOS uses FSEvents and is not affected. The watcher now uses polling (`usePolling: true`) on Linux, which is more reliable than `fs.watch` there.
- **Acceptance Criteria:**
  - [x] **Given** a project on Linux with files changing outside an agent turn, **when** Astrometrics is open, **then** the ring shows file marks for the changed files. (Shown by tests; a hand check on a Linux install is still owed.)
  - [x] **Given** the watcher starts on Linux, **then** it uses polling and reports `usePolling: true` in its chokidar options.
- **Dependencies:** US-0418

**US-0080: A measured baseline for the app's memory, startup time and idle CPU** ✅ Released in v0.4.2 (intent `261205-perf-baseline`)
- As a **developer running THADEUS on a machine with little memory**, in order to **know whether a change makes the app faster or slower**, I would like **one command that measures the app's memory, startup time and idle CPU, and a committed baseline to compare with**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Asked for 2026-12-05: the app must be as fast as possible, also with limited RAM. A read of the code found heavy journal reads, an eager renderer bundle (3.2 MB) and timers that run while nothing happens (US-0081–US-0083), but nothing has been measured. US-0079 showed how far it can go (200% CPU, 4.8 GB). This story comes first so every later fix shows a before and after.
- **Acceptance Criteria:**
  - [x] **Given** the built app and a project fixture the size of this repository (about 120 intents and 25 journal files of 4 MB), **when** `npm run perf` runs, **then** it reports the time from launch to the first view shown, the memory of the main process and of the renderer (working set from `app.getAppMetrics()`) after start, after opening each main view once, and after 60 seconds idle, and the average CPU of all the app's processes over that idle minute.
  - [x] The first results are committed in `docs/perf/baseline.md` with the date, commit, platform and machine.
  - [x] **Given** a run on the same platform whose startup time or peak memory is more than 25% above the baseline, **then** the script exits non-zero and names the figure.
  - [x] No new dependency; the fixture is generated by the script, not committed.
- **Dependencies:** US-0608 (the built-app Playwright setup)

**US-0081: Free flight reads only the journal lines it has not read yet** ✅ Released in v0.4.2 (intent `261205-journal-incremental-read`)
- As a **developer with many free sessions**, in order to **open Free flight without the app growing by hundreds of MB**, I would like **the journal to be read once and then only where it has grown**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** `freeflight:list` calls `readJournals` (`src/main/freeSessions.js`), which reads every `.thadeus/journal/*.jsonl` whole (this repository: 27 files, 96 MB, up to 5 MB each) and parses every line, each time the list loads. At every turn end, `lastTurnFree` reads the whole journal of that session (up to 5 MB) to classify only its last turn. Journal files are only ever appended to.
- **Acceptance Criteria:**
  - [x] **Given** the Free flight list is loaded twice with no journal change, **then** the second load reads no journal file content (tested with a file system stand-in that counts reads).
  - [x] **Given** a journal file has grown since the last read, **then** only the bytes after the last read size are read. **Given** a file that is smaller than before or was replaced, **then** it is read whole again.
  - [ ] Main keeps a summary per session (what the list shows), not the journal lines. **Given** the US-0080 fixture, **then** opening Free flight raises main process memory by less than 50 MB, measured with `npm run perf`.
  - [ ] **Given** a turn ends, **then** `lastTurnFree` answers from the journal writer's own record of the session's current turn, with no file read. **Given** the app was restarted since that session's last turn began, **then** it reads at most the last 256 KB of the file.
  - [x] The list shows the same sessions, titles, costs and turn kinds as before (the existing free flight tests pass unchanged), and a broken line is still skipped with a log line.
  - **Not met, approved 2026-12-05:**
    - **Memory:** a summary per session is kept, but with the fixture (one line per turn) opening Free flight raises main memory by 79 MB, against 65 MB before.
    - **Turn end:** `lastTurnFree` reads only the bytes the turn added, through the same cache, instead of a record from the journal writer.
- **Dependencies:** US-0080, US-1501, US-1503

**US-0082: Views load when they are first opened** ✅ Released in v0.4.2 (intent `261205-lazy-views`)
- As a **developer starting THADEUS**, in order to **see the first view sooner and keep less in memory**, I would like **each large view to load only when I first open it**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Only the editor (`MonacoPane`) loads on demand today. Astrometrics, Velocity (visx charts), Replay, the waterfall, the token view, the plan views and the markdown reader are all in the 3.2 MB startup bundle and stay in memory.
- **Acceptance Criteria:**
  - [x] The views above load through `React.lazy`, as `MonacoPane` does, and the main renderer bundle in `out/renderer/assets/` is under 2 MB (checked by a test on the build output).
  - [x] **Given** a view is loading, **then** an LCARS loading strip shows in its place, never a blank area. **Given** it fails to load, **then** an error with a Try again button shows.
  - [x] Startup time to the first view is lower than in the US-0080 baseline, measured with `npm run perf`.
  - [x] The built-app end-to-end tests pass unchanged.
- **Dependencies:** US-0080

**US-0083: No work while nothing happens: idle timers and the Astrometrics frame rate** ✅ Released in v0.4.2
- As a **developer who leaves THADEUS open all day**, in order to **keep the machine's CPU and battery for my own work**, I would like **the app to do nothing while nothing changes**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** `Waterfall.jsx`, `BoltDag.jsx`, `Replay.jsx` and `AgentProgress.jsx` redraw once a second while they are shown, whether anything is running or not. With motion set to full, Astrometrics (`PulseView.jsx`) redraws its whole canvas on every frame, about 60 times a second.
- **Acceptance Criteria:**
  - [x] **Given** no stage, turn or Bolt is open and Replay is not playing, **then** these four components run no timer (tested with fake timers: no redraw after 5 seconds).
  - [x] **Given** the window is hidden or minimised, **then** every such timer stops, and **given** it is shown again, **then** the times shown are correct at once.
  - [x] **Given** motion is set to full, **then** Astrometrics draws at most 30 frames a second, and none while the window is hidden.
  - [x] **Given** a project is open and nothing changes for 60 seconds, **then** the average CPU of all the app's processes is under 2%, measured with `npm run perf` on macOS.
- **Notes:** Not in this story: narrowing what the Linux polling watcher checks every second (`watchProjectFiles`, US-0077). Take it as its own story if `npm run perf` on Linux shows it matters.
- **Dependencies:** US-0080, US-0079

**US-0084: Linux update flow handles authentication and upgrade state correctly** ✅ Released in v0.4.2
- As a **T.H.A.D.E.U.S. user on Linux**, in order to **install and update the application reliably**, I would like **the update flow to handle authentication correctly and explain clearly which update action is available**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-12-05. A password prompt in the application dialog appears to cause updates to fail consistently. The relationship between “Push” and “Upgrade” is confusing when the action is available. The Linux distribution, package format, password prompt origin and failing update path are not yet established; investigate these before choosing an implementation.
- **Acceptance Criteria:**
  - [x] Given a supported Linux installation requires elevated privileges, when an update needs authentication, then the correct system-supported authentication flow is used and the update can proceed.
  - [x] Given authentication succeeds, then the update completes and the application reports the actual result.
  - [x] Given authentication fails or is cancelled, then the update stops safely and presents an actionable error; it must not report success.
  - [x] Passwords and credentials are never written to application logs, updater logs or persistent application state.
  - [x] Push and Upgrade actions clearly communicate what each does and are only shown when valid in the current state.
  - [x] Tests cover successful authentication, rejected authentication, cancellation and update-state transitions.
  - [ ] Behaviour is verified on at least one supported Linux distribution and package format.
- **Open questions:** Which distribution and package format were used? Does the password prompt originate from T.H.A.D.E.U.S. or the OS/package manager? What operation does “Push” represent in the current UI?

**US-0085: Make starting a new session reliable** ✅ Released in v0.4.2
- As a **developer**, in order to **start a fresh working session when I need one**, I would like **the New session action to work consistently and create exactly one usable session**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-12-05 as “New session – works sometime.” The intermittent behaviour is established, but the trigger, failure mode and affected harness are unknown. Reproduce and classify the failure before implementation.
- **Acceptance Criteria:**
  - [x] Given a valid project and supported harness, when the user selects New session, then a new session is created and becomes available in the UI.
  - [x] Given the user selects New session once, then exactly one session is created; retries or duplicate events do not create unintended duplicate sessions.
  - [x] Given session creation is in progress, then the UI communicates that state and prevents accidental duplicate submissions without blocking unrelated work.
  - [x] Given session creation fails, then the user receives a clear error and can retry without restarting the application.
  - [x] Given a new session starts after an earlier session ended or became inactive, then it is not incorrectly attached to the previous session.
  - [x] Session identity, selected project and harness association remain correct after creation.
  - [x] Automated tests cover successful creation, delayed creation, failure/retry and duplicate-event handling.
  - [ ] The fix is verified with the supported harnesses affected by the investigation.
- **Open questions:** Does the failure occur with Claude Code, OpenCode or both? Does the action appear to do nothing, create a session without showing it, or fail to launch the harness? Does it occur only when a project is already open?

**US-0086: Two tests that fail under load** ✅ Released in v0.4.2
- As a **developer**, in order to **trust a red full suite**, I would like **the two tests that fail only when the whole suite runs to pass every time**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Found in Build and Test for US-0081 and US-0083 (2026-12-05). `freeSessions.test.js` "NFR2: 200 sessions … under 500 ms" fails about once in three full runs. One `SpeckitRules.test.jsx` constitution test fails under load: it waits on the markdown that loads on demand since US-0082. Both pass when run alone.
- **Acceptance Criteria:**
  - [x] Given the full suite runs three times in a row, then both tests pass every time.
  - [x] The 500 ms limit stays and is measured on the work the requirement names, not loosened.
  - [x] No other assertion is loosened.

---

**US-0087: The park and unpark logic of an intent is audited and fixed** ✅ Released in v0.4.3
- As a **developer parking and unparking an intent**, in order to **trust that park stops the work and unpark resumes it at the right stage**, I would like **the park/unpark logic of an intent to be audited and fixed so it works the same way every time**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported by the person: park/unpark of an intent is clearly broken or badly implemented. The logic needs to be audited before it is fixed, because a wrong park can leave work running and a wrong unpark can resume at the wrong stage or leave the intent in an inconsistent state. US-0037 already fixed the look of the park/resume controls; the logic underneath them is still untrusted.
- **Acceptance Criteria:**
  - [x] The park/unpark logic across the app (ParkControls in `src/renderer/IntentDetail.jsx`, `unparkThenResume` in `src/renderer/ResumeButton.jsx`, `aidlc engine orchestrate park --person-asked` in `src/main/sessionHandoff.js`, and the state and stage changes each triggers) is read and its broken or inconsistent behaviour is written down in this story's Notes before any fix.
  - [x] **Given** an intent in flight, **when** Park is chosen, **then** the work stops, the intent shows parked at its stage, and Resume resumes it at that stage.
  - [x] **Given** a parked intent, **when** Unpark is chosen, **then** the intent resumes at the stage it was parked at, not at a later or earlier one.
  - [x] **Given** an intent that is complete, **then** Park is not offered and Unpark is not offered.
  - [x] **Given** Park and Unpark are chosen in quick succession, **then** no duplicate work starts and the intent ends in a single clear state.
  - [x] Every new text goes through `t()` in Swedish and English, in the LCARS look; a state is never shown by colour alone.
  - [x] A failing test shows the broken behaviour before the fix and passes after it; the existing suite stays green.
- **Notes:** Start from the root cause: where park is requested, where unpark happens, and how the intent's state and stage are changed by each. Runs on the `quick-fix` plan.
  - **Audit (before the fix):** (1) Park only set a marker; a working agent was not told to stop. (2) A team Unit park writes no audit event, so the app never sees it: engine-owned, left to AI-DLC. (3) A park seen only through `aidlc engine status` took the current stage as the parked stage; the state file's `Parked At Stage` was never read. (4) The Resume label preferred the current stage over the parked one. (5) Unpark read a cached list without the park status, so a just-parked intent was refused with a misleading handoff text. (6) Park and Resume trusted only intents.json's `in-flight`, not a Completed state file. (7) A leftover parked mark was cleared only on archived intents. (8) A double-click on Unpark and resume unparked and typed twice. (9) Park's busy flag cleared before the list showed parked, so a second click parked again. (10) Park and Resume shared no in-flight state. (11) Main allowed unpark while an agent still worked. (12) The Mode readout and the token view stayed live while parked. (13) A refusal with no reason showed an empty alert.
  - **Fixed:** all but (2). Park also types the US-0039 park request into a working agent's tab; main refuses a second park and an unpark while an agent works; parked state and stage come from the state file first; one shared in-flight flag; finished intents show neither control.
- **Dependencies:** US-0037

---

**US-0088: Free flight details and list overhaul** ➡️ Moved to [US-1509](epic-15-free-flight.md) (EPIC-15)
- As a **developer using Free flight**, in order to **tell free sessions apart at a glance and read what each one did**, I would like **the Free flight list and its details page overhauled so every row uses its width, sessions are easy to tell apart, and the details show what the session touched, committed and cost**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Free flight (EPIC-15) shows agent work done outside the framework. US-1503 built the view and US-1507 fixed the list, but the list and its details still need an overhaul: rows do not reliably use their width, two sessions started in the same minute on the same branch are hard to tell apart, and the details page does not show enough about what the session touched, committed and costed.
- **Acceptance Criteria:**
  - [ ] **Given** more sessions than fit, **when** the Free flight view is open, **then** the list scrolls inside the view and never draws over the terminal or the Quick commands bar.
  - [ ] **Given** two sessions that start in the same minute on the same branch, **then** each row shows something that tells them apart (its saved title, or its first changed file and its turn count), and the sessions stay sorted newest first.
  - [ ] **Given** a free session that edited files and made commits, **then** its detail lists the files (opening in the editor) and the commits, linked to their pull request when there is one.
  - [ ] **Given** recorded token readings, **then** a session's cost counts only its free turns, and every free session adds up to the project total.
  - [ ] The list and detail follow the LCARS look: same row shape, colours, spacing and elbow framing as the intents list.
  - [ ] Every text goes through `t()` in Swedish and English.
  - [ ] A failing test shows the broken behaviour before the fix and passes after it; the existing suite stays green.
- **Notes:** Builds on US-1503 and US-1507. Runs on the `quick-fix` plan.
- **Dependencies:** US-1503, US-1507

---

**US-0089: Identify planning sessions and user-story creation sessions and mark them as such** ✅ Released in v0.4.6 (intent `261209-planning-session-marks`)
- As a **developer reading activity and cost**, in order to **see which sessions did planning work or created user stories**, I would like **sessions that run AI-DLC planning stages or create user stories to be identified and marked as such, so they are not mistaken for free sessions**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Turns are classified as `aidlc`, `speckit` or `free` (US-1502), but within `aidlc` there is no distinction between a session that does planning (scoping, delivery planning, requirements) and one that builds code. Sessions that create user stories are not marked either. Without this, cost and activity views cannot separate planning work from building work, and free flight may misclassify planning sessions.
- **Acceptance Criteria:**
  - [x] **Given** a session that runs an AI-DLC planning stage, **then** it is marked as a planning session, distinct from a build session.
  - [x] **Given** a session that creates user stories, **then** it is marked as user-story creation work.
  - [ ] **Given** a marked session, **then** it shows its mark in the activity views and its cost is attributed to planning or story creation, not free flight. *(Partly met: story-creation sessions show their mark in Free flight and their cost moved to its own bucket; the planning mark exists on turns but is not yet shown in a view.)*
  - [x] **Given** a session with no planning or story-creation work, **then** it keeps its current `aidlc`/`speckit`/`free` classification.
  - [x] Every text goes through `t()` in Swedish and English.
  - [x] A failing test shows the missing mark before the fix and passes after it; the existing suite stays green.
- **Notes:** Extends turn classification in `src/shared/turnKind.js` (US-1502). Runs on the `quick-fix` plan.
- **Dependencies:** US-1502

---

**US-0090: Hypothetical cost for opencode models and Claude models not recording prices** ✅ Released in v0.4.3 (intent `261206-estimated-model-cost`)
- As a **developer watching cost**, in order to **see a cost for every model the agents use**, I would like **models without a recorded price — opencode models and any Claude model missing a price — to get a hypothetical/estimated price so cost still shows, clearly marked as an estimate**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Cost recording needs a price per model. Opencode models and some Claude models do not have prices in the price table, so their turns record no cost and the project total undercounts. Without a fallback, those sessions are invisible in Cost and Velocity.
- **Acceptance Criteria:**
  - [x] **Given** an opencode model with no recorded price, **then** the app assigns it a hypothetical/estimated price and marks the cost as an estimate.
  - [x] **Given** a Claude model with no recorded price, **then** the same hypothetical price and estimate marking apply.
  - [x] **Given** estimated cost, **then** it is shown as an estimate, never as a confirmed figure, in Cost and Velocity.
  - [x] **Given** a model with a real price, **then** its cost is unchanged and shown as confirmed.
  - [x] Every text goes through `t()` in Swedish and English.
  - [x] A failing test shows the missing cost before the fix and passes after it; the existing suite stays green.
- **Notes:** Ties into cost recording (`US-0214`) and the cost views. Runs on the `quick-fix` plan.
- **Dependencies:** US-0214

**US-0091: Astrometrics shows pieces of code from agent commands as file names** ✅ Released in v0.4.4 (intent `261208-code-not-filenames`)
- As a **developer watching Astrometrics**, in order to **trust the file marks on the ring**, I would like **only real file paths to become file marks, never fragments of code from an agent's commands or edits**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-12-06 with a screenshot taken while agents edited `scene.js`: the ring showed marks named `m.sphereLabel`, `g.map`, `n.edges.leng…`, `x.ch+':'`, `d${i` and `f${i}.js`. These are pieces of code from the agents' tool input (shell commands, search patterns or edit text) taken as file paths when activity is turned into touches.
- **Acceptance Criteria:**
  - [x] **Given** a tool call whose command, pattern or edit text holds code such as `m.sphereLabel` or `f${i}.js`, **then** no file mark is made for those fragments.
  - [x] **Given** a tool call on a real file path (Read, Edit, Write, or a path in a command), **then** its file mark appears as today.
  - [x] A failing test with the reported fragments shows the bug before the fix and passes after it; the existing suite stays green.
- **Notes:** Cause found 2026-12-06: the shell branch of `pulsePaths` in `src/main/pulse.js` splits `input.command` into words, and `pathLike` accepts any word holding a `/` or ending in `.word`, so code inside `node -e "…"` becomes a path. Fix: reject words with code characters (`${`, `(`, `)`, `+`, `'`, `"`, `=`, `;`); Decided 2026-12-08: no known-extension rule, so `src/main` and other paths with a slash keep working; a word without a slash needs a short lowercase extension (a letter, then up to four letters or digits) on a stem longer than one character, which drops JavaScript member access such as `g.map` and `x.ch`. Known limit: a member call shaped like a file (`console.log`) still counts. Runs on the `quick-fix` plan.
- **Dependencies:** US-0426

**US-0092: A session started in the app's terminal shows once in Free flight, not also as a rebuilt copy** ✅ Released in v0.4.6 (intent `261209-free-session-copy`)
- As a **developer following free sessions**, in order to **see each session once, with its branch, commits and cost**, I would like **the transcript rebuild to recognise a session the app's hooks already recorded**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-12-09 with a screenshot: a Claude Code session in the app's terminal showed as "REBUILT" with no branch, files or cost, next to its live record. The hooks key the journal by the app's channel id (`src/main/agentChannel.js`), the transcript rebuild (US-1504) by Claude's session id, and `planBackfill` in `src/main/journalBackfill.js` compares only journal keys, so every such session is rebuilt as a copy.
- **Acceptance Criteria:**
  - [x] **Given** a Claude Code session the hooks recorded under the app's channel id, **then** the hook journal also records Claude's own session id.
  - [x] **Given** a transcript whose session id a hook journal already names, **then** the rebuild skips it and Free flight shows the session once, with its branch, commits and cost.
  - [x] **Given** a transcript no hook journal names, **then** it is rebuilt as today.
  - [x] A failing test shows the copy before the fix and passes after it; the existing suite stays green.
- **Notes:** The hook journal keeps the channel id as its key, since the cost bucket and channel routing use it. Copies already written are left as they are. Runs on the `quick-fix` plan.
- **Dependencies:** US-1501, US-1504

**US-0093: Free flight lists the files a session changed through shell commands** ✅ Released in v0.4.6 (intent `261209-shell-edited-files`)
- As a **developer following free sessions**, in order to **see every file a session changed**, I would like **files changed by shell commands, not only by Edit and Write, to show in the session's file list**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** Reported 2026-12-09: a session that edited `README.md` through a Bash script and committed it listed no files. Free flight takes files only from `line.path` (`src/main/freeSessions.js`), which is set only for tools that write a file.
- **Acceptance Criteria:**
  - [x] **Given** a session whose commits change files, **then** those files show in its file list, without duplicates.
  - [x] **Given** a session that changed files with Edit or Write, **then** they show as today.
  - [x] A failing test shows the missing file before the fix and passes after it; the existing suite stays green.
- **Notes:** Proposed fix: fill the list from the commits in the session's head range. Runs on the `quick-fix` plan.
- **Dependencies:** US-1503, US-0092

**US-0094: The app stays within the Linux memory budget again after US-1506** ✅ Released in v0.4.6
- As a **developer releasing the app**, in order to **ship v0.4.6**, I would like **the app's idle memory on Linux back under its 381 MB budget**.
- **Epic:** EPIC-00
- **Priority:** Highest
- **Complexity:** Small
- **Background:** Reported 2026-12-10: the v0.4.6 tag's release run stopped on the perf check: memoryMb 401 MB, and 398 MB on the rerun, against the Linux budget of 381 MB (`docs/perf/budgets.json`). US-1506's pull request #270 already failed the same check at 400 MB, and US-1505's passed, so US-1506 most likely added about 20 MB.
- **Acceptance Criteria:**
  - [ ] **Given** the CI perf check on Linux, **then** memoryMb and memoryHourMb are at or under 381 MB, with the budget unchanged.
  - [x] A failing test shows the cause before the fix and passes after it; the existing suite stays green.
  - [x] Promote, the "Promoted to" link and the free share still work as US-1506 describes.
- **Notes:** Runs on the `quick-fix` plan. After the merge, the unpublished v0.4.6 tag is deleted and set again on the fixed `main` (the person chose this).
- **Dependencies:** US-1506, US-0429

**US-0095: Astrometrics keeps one layout whether the project is live or idle** ✅ Released in v0.4.7
- As a **developer watching agents**, in order to **read Astrometrics the same way in every project**, I would like **its layout to depend only on the window size, not on whether the project has recent activity**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-12-14 with two screenshots. In a live project (visinv) the stat tiles sat in a row above a small ring. In an idle project (aidlc-dash) they sat in the arm under the elbow, beside a large ring. Cause: the short-window switch in `PulseView.jsx` `fit()` (US-0063 FR10) compares the arm's height, and since US-0424 FR3.1 the arm shows the "Last 15 minutes" block only when there are touches. A live project therefore gets a taller arm and the row layout. The switch is also not rerun when that block appears or disappears.
- **Acceptance Criteria:**
  - [x] **Given** the same window size, **when** the project is live or idle, **then** Astrometrics shows the same layout (elbow and arm, or the short-window row).
  - [x] **Given** a project goes live or idle while the view is open, **then** the layout does not change.
  - [x] The short-window row layout still appears when the window is too short (US-0063 FR10).
  - [x] A failing test shows the cause before the fix and passes after it; the existing suite stays green.
- **Notes:** Runs on the `quick-fix` plan. The v0.4.7 release (#276) waits for it (the person's choice).
- **Dependencies:** US-0063, US-0424

**US-0096: Free Flight shows work done after `/clear` in a tab that ran `/aidlc`** ✅ Released in v0.4.8
- As a **developer running an agent without AI-DLC**, in order to **see that work in Free Flight**, I would like **each Claude session in an app tab to count on its own, so an earlier `/aidlc` session in the same tab does not hide it**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-12-14 in visinv: an agent ran without AI-DLC (6 commits), but Free Flight stayed empty. The tab had run `/aidlc`, then `/clear`, and the hook journal holds both Claude sessions. `classifyTurns` (`src/shared/turnKind.js`) carries the last `/aidlc` over the whole file, so the later turns count as `aidlc` and `allTurnsFree` (`src/main/freeSessions.js`) drops the journal. Second cause: `journalKind` (`src/main/journalBackfill.js`) reads only the first `harnessSessionId`, so the later session is also rebuilt into a duplicate journal without file paths or git heads, which does not qualify.
- **Acceptance Criteria:**
  - [x] **Given** a hook journal with an `/aidlc` session and, after `/clear`, a session without AI-DLC that changed files, **when** Free Flight lists sessions, **then** the later session shows as its own free-flight session.
  - [x] **Given** that journal, **then** the earlier `/aidlc` session is still not shown as free flight.
  - [x] **Given** a hook journal that names several Claude sessions, **then** the backfill rebuilds none of them into a duplicate journal.
  - [x] Titles, the timeline and promotions work for a session split this way.
  - [x] A failing test shows each cause before the fix and passes after it; the existing suite stays green.
- **Notes:** Runs on the `quick-fix` plan. Fix: a change of `harnessSessionId` starts a new session in `readJournals`; `journalKind` collects every `harnessSessionId`.
- **Dependencies:** US-1502, US-1503, US-1504, US-0092

**US-0097: The rule pack tells an agent to return to an up-to-date `main` after a merge** ✅ Done
- As a **developer working with an agent in the app**, in order to **start the next piece of work from a current `main`**, I would like **the THADEUS rule pack to tell the agent to go back to `main` once a PR is merged and the work is done, without losing the files the app writes**.
- **Epic:** EPIC-00
- **Priority:** Medium
- **Complexity:** Small
- **Background:** After a merge the agent often stays on the finished branch. A plain `git switch` fails because the app keeps writing `.thadeus/` files, which are tracked and always dirty. The rule: stash only `.thadeus/`, switch, `git pull --ff-only`, pop; if the pop fails, keep the newest files and lose nothing.
- **Acceptance Criteria:**
  - [x] **Given** the shipped THADEUS rule pack, **then** `project.md` gets the line: "Once a PR is merged and the work is done, go back to `main`: stash only `.thadeus/`, switch, `git pull --ff-only`, pop. If the pop fails, keep the newest files and lose nothing."
  - [x] **Given** a project that already has the pack, **then** the new line is offered through the pack's existing preview and save (US-0212, as for US-0032); nothing is written before the person saves.
  - [x] **Given** the pack with the new line, **then** it stays within its limits (US-0212 NFR2: 8 lines, 800 characters) and the clash check against `team.md` and `org.md` finds nothing.
  - [x] **Given** the line is removed from the pack, **then** a test fails; the existing suite stays green.
- **Notes:** Made as a plain pull request, outside an AI-DLC workflow. Touches `src/shared/costRules.js` and `tests/main/costRules.test.js`.
- **Dependencies:** US-0212, US-0032

**US-0098: Free flight shows every session that did project work outside an intent or a spec** ✅ Released in v0.4.9
- As a **developer who asks agents for work outside AI-DLC and Spec Kit**, in order to **see all of that work in Free flight**, I would like **every session part that changed project files or made commits, and that is not inside an intent or a Spec Kit feature, to show as free flight, while small questions do not**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-12-19, after v0.4.8. Free flight shows 5 sessions in this project and 5 in visinv, while 45 here and 8 in visinv did real work and are dropped (2026-12-19 analysis by the app's own rule). Causes: one turn of another kind drops the whole session (`allTurnsFree`, `src/main/freeSessions.js`); a turn counts as AI-DLC when the clone's shared audit shard grows during it, so an AI-DLC session in another tab turns free work into AI-DLC (`src/shared/turnKind.js`); a `/aidlc` or `/speckit-` command gives its kind to every turn of the session, also the ones before it and the free ones after it without `/clear`; sessions rebuilt from transcripts carry no file paths or git heads (`linesOfTranscript`, `src/main/journalBackfill.js`); opencode journals carry no file paths; and the commit count takes everything between the first and last HEAD, including other sessions' commits (one session shows 491).
- **Acceptance Criteria:**
  - [x] **Given** a session whose turns are free except one marked AI-DLC or Spec Kit, **then** its free turns that changed files or made commits show as free flight, and the framework turns stay linked to their intent or feature.
  - [x] **Given** an AI-DLC session writing to the audit shard in another tab, **then** a free session's turns are not marked AI-DLC because of it.
  - [x] **Given** a session that runs `/aidlc` and later does free work without `/clear`, **then** the free work after the AI-DLC work ends shows as free flight.
  - [x] **Given** a session rebuilt from a transcript that used Edit or Write, **then** it carries the file paths and shows as free flight.
  - [x] **Given** an opencode session that changed files, **then** its file paths are recorded and it shows as free flight.
  - [x] **Given** a session part with only questions and reads (no changed file, no commit), **then** it does not show.
  - [x] A session's commits are only those its own turns made, not commits from other sessions or pulls.
  - [x] **Given** the real journals of this project and visinv, **then** the sessions named in the analysis (for example claude-34bca503, claude-4f2dd089, claude-3a5d9cb1) show; a failing test shows each cause before the fix.
- **Dependencies:** US-1502, US-1503, US-1504, US-0092, US-0093, US-0096

**US-0099: Free flight's list and detail look and work like the AI-DLC intent view** ✅ Released in v0.4.9
- As a **developer who follows both intents and free work**, in order to **read a free session the same way as an intent**, I would like **the Free flight list rows and the session detail built from the same parts as the intent list and intent detail**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-12-19. The list uses its own `FreeRow` (`src/renderer/FreeFlightView.jsx`), not the intent row; the US-1509 criterion "the same row shape … as the intents" is still open in practice. The detail has four tabs (turns, files, commits, timeline) and stacks Waterfall, AgentTree and Replay in one timeline panel, while `IntentDetail.jsx` gives Waterfall, Replay and Cost their own tabs and shows the token arm and token detail.
- **Acceptance Criteria:**
  - [x] **Given** the Free flight list, **then** each row is the intent row component with the same shape, colours, spacing and chips, showing the session's title, kind of tool, branch, files, commits and cost.
  - [x] **Given** a free session opened, **then** its detail uses the intent detail's header, tab bar and arm, with Waterfall, Replay and Cost as their own tabs, plus the tabs only free flight has (turns, files, commits).
  - [x] **Given** a free session, **then** the token arm and token detail show its tokens like an intent's.
  - [x] Visual tests: a Playwright screenshot of the Free flight list and of a session detail is compared with the intent list and intent detail on the same fixture, and the screenshots are added as baselines that fail on a layout change.
  - [x] All text goes through `t()` in Swedish and English, in the LCARS look.
- **Dependencies:** US-1503, US-1509, US-0098

**US-0100: Astrometrics fills its view, shows free sessions and readable labels** ✅ Released in v0.4.9
- As a **developer watching my agents in Astrometrics**, in order to **read what they touch**, I would like **the ring to fill the view without being cut off, free sessions to show under "All project activity", and labels to read as names, not raw ids**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Medium
- **Background:** Reported 2026-12-19 with a screenshot of the full-screen view: the ring is about 200 px wide in a much larger area, its bottom is cut off by the frame bar, and a large empty area is left below; the labels in the ring cannot be read. The Busiest tile shows `aidlc-developer-agent · a545 · Claude Code [CLD]` (an agent id fragment and the tool code, wrapped). The Tools tile lists the coding tools, and the READ / WRITE / DELETE legend shows empty boxes. Free sessions do not show in the ring.
- **Acceptance Criteria:**
  - [x] **Given** Astrometrics in full screen and in the normal window, **then** the ring takes the free space of the view and is never cut off by the frame or the terminal.
  - [x] **Given** a ring with files, **then** its labels are readable at 100% zoom, without emojis or raw markdown.
  - [x] **Given** a subagent is busiest, **then** the Busiest tile shows the agent's name and its tool on one line, without an id fragment.
  - [x] **Given** the READ / WRITE / DELETE legend, **then** each box shows its colour as drawn in the chart.
  - [x] **Given** "All project activity" and a free session that touches files, **then** its files show in the ring like those of an intent.
  - [x] Visual tests: Playwright screenshots of Astrometrics in full screen and in the window, on a fixture with live agents, are added as baselines that fail when the ring is cut off or shrinks.
- **Dependencies:** US-0091, US-0095, US-0098

**US-9901: The intent list and Timeline draw as fast as before v0.4.9** ✅ Done, not reproducible (no code change)
- As a **developer moving between intents**, in order to **keep the app smooth**, I would like **the intent list and the Timeline tab to draw their frames as fast as they did in v0.4.8**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Found 2026-12-20 on release PR #282: the built-app frame test US-0050 (b) (25 intents, 2,000 events) failed twice on the CI Mac with a p95 of 21.4 and 25.2 ms against its 20 ms limit; v0.4.8 measured 18.3 ms. US-0099 rebuilt the intent row and the intent detail frame (#281), the likely cause. Blocks the v0.4.9 tag.
- **Acceptance Criteria:**
  - [ ] **Given** 25 intents and 2,000 events, **then** entering the intent list and the Timeline keeps the p95 frame at or under 20 ms on the CI Mac (`tests/e2e/motion.spec.js`, US-0050 (b)).
  - [ ] The Free flight and intent views keep the look and screenshots of US-0099 and US-0100.
- **Dependencies:** US-0050, US-0099

**US-9902: Astrometrics keeps its one layout when nothing is happening** ✅ Released in v0.4.10
- As a **developer looking at Astrometrics between runs**, in order to **trust the view**, I would like **the idle, empty Astrometrics to keep the same frame, tiles and ring as the live view**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Found 2026-12-20 in v0.4.9, full screen, idle, no file activity (reference image `astrometrics-idle-broken-2026-12-20.png` beside the v0.4.9 Astrometrics reference). The ring collapses to a few needle lines; the "ring is quiet" card covers the upper elbow; the tile column starts halfway down the arm and Tools hangs below the bottom bar; Last 15 minutes is missing; the lower elbow is gone; the frame stops well above the bottom of the screen. US-0100 only checked states with activity.
- **Acceptance Criteria:**
  - [x] **Given** no file activity, **then** the ring shows as a whole empty ring at the same size it has with activity, never as lines or slivers.
  - [x] **Given** no file activity, **then** the tiles (Last minute, Files, Busiest, Tools, Last 15 minutes) sit in the left arm exactly as in the live view, inside the frame, with both elbows whole.
  - [x] The empty-state note sits inside the stage and covers no frame piece.
  - [x] The frame fills the window to its bottom edge in full screen and in the window, idle and live alike.
  - [x] A screenshot test covers the idle, empty state in the window and in full screen, and fails on v0.4.9.
- **Dependencies:** US-0100

**US-9903: The Astrometrics ring never gets too small and stays sharp at every zoom** ✅ Released in v0.4.11 (intent `261226-astrometrics-ring-size`)
- As a **developer watching Astrometrics with the terminal open**, in order to **read the ring at any time**, I would like **the ring to stop shrinking at 75% of its full size and go in under the terminal instead, with sharp text and lines at every zoom level**.
- **Epic:** EPIC-00
- **Priority:** High
- **Complexity:** Small
- **Background:** Reported 2026-12-26 about the ring's quality and the zoom levels: it must not get too small, and at 60% of the ring's size it must go under the terminal. The person raised the limit to 75% the same day. Today the stage shrinks to 160 px and the zoom goes out to 50% on top of that. This changes US-9902, where the ring was never under the terminal. Full size is the ring's size in the window with the terminal closed, at 100% zoom.
- **Acceptance Criteria:**
  - [x] **Given** less room, **then** the ring shrinks with it down to 75% of its full size and never below.
  - [x] **Given** less room than the 75% ring needs, **then** the ring keeps that size and its lower part goes in under the terminal.
  - [x] **Given** any zoom level, **then** zoom and room together never draw the ring below 75% of its full size.
  - [x] **Given** the lowest zoom, 100%, 200% or 400%, **then** the ring's text, lines and spheres are sharp and readable.
  - [x] **Given** an open project, **then** the small text on the ring is that project's own folders, never made-up text, also when no file has been touched.
  - [x] The layout is the same in every state, terminal open or closed: tiles in the left arm, ring in the stage, Activity Focus top right.
- **Dependencies:** US-9902
