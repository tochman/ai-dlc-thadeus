# EPIC-17: Usability review — prove the app is clear, consistent and correct before v1.0.0

> Epic file — for an overview of all epics see [FEATURES.md](../FEATURES.md).

---

> Asked for 2026-12-04: before v1.0.0 the app needs a comprehensive usability review that makes sure every button is enabled or disabled at the right time, that the flows are understandable, and that the interface is seamless and intuitive, automated as far as possible. The plan is [docs/plans/2026-12-04-usability-review-plan.md](../plans/2026-12-04-usability-review-plan.md). It has six layers, from fully mechanical to fully human: a control state matrix, static checks, accessibility and keyboard specs, journey specs, an AI heuristic review with a challenger agent, and think-aloud sessions. All findings go to GitHub issues labelled `usability`, and the gate for v1.0.0 is written in the plan.
>
> The review works through three ranked personas: a solo developer new to AI-DLC, a team member, and a free flight user. Its tests run on macOS and Linux at 960 × 600, 1280 × 900 and 1440 × 900.

**Stories:** US-1701–US-1712

**Status (2026-12-04):** 📋 US-1701–US-1712 planned, for v1.0.0 ([release plan](../releases/1.0.0.md)).

---

**Done for every story here:** "in the LCARS look" means the view uses the existing LCARS components and palette variables, with no new colours or one-off styles. "Through `t()` in Swedish and English" means every user-facing text has a key in both `sv.json` and `en.json`, checked by `tests/main/i18nKeys.test.js`.

## User Stories

**US-1701: States the review can reproduce, and a register for its findings** 📋 Planned, for v1.0.0
- As a **developer**, in order to **review the app in every situation a user can meet**, I would like **each state in the plan's matrix to be reproducible from a fixture and stand-in tools, and a place where every finding is recorded**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Medium
- **Source:** Plan, Layer 1 and Findings register
- **Acceptance Criteria:**
  - [ ] **Given** the plan's six dimensions (project, work, agent, tools, git, window size), **then** `tests/e2e/states.js` lists a pairwise set of states (every pair of values in at least one state), each with the fixture, stand-in tool answers, settings and window size that produce it.
  - [ ] **Given** a state, **then** one helper opens the built app in it, with its own user data folder, as the existing specs do.
  - [ ] **Given** a fixture the matrix needs and the repository lacks (a Spec Kit project waiting for an answer, a dirty tree behind `main`, an offline remote), **then** it is added under `tests/fixtures/`.
  - [ ] The labels `usability` and `severity:0` to `severity:4` exist, and `docs/usability/README.md` explains the scale and links the issue query.
- **Dependencies:** none

**US-1702: The control state matrix** 📋 Planned, for v1.0.0
- As a **developer**, in order to **catch a button that is enabled or disabled at the wrong time**, I would like **a test that records every control's state in every matrix state and fails on any unaccepted change**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Large
- **Source:** Plan, Layer 1
- **Acceptance Criteria:**
  - [ ] **Given** each state from US-1701, **then** `controlMatrix.spec.js` visits every view reachable from the main navigation and records, for every button, link, pill and input, its test id, accessible name, visibility, enabled state and tooltip text.
  - [ ] The result is committed as JSON and as a readable table. **Given** a change in any control's enabled state or visibility, **then** the spec fails until the baseline is updated on purpose.
  - [ ] **Given** a disabled control without tooltip text, an enabled control without an accessible name, or two visible controls with the same name in one view, **then** the spec fails and names them.
  - [ ] **Given** an action that is running (made to last with a slow stand-in tool), **then** the control that started it is not enabled until the action ends.
- **Dependencies:** US-1701

**US-1703: Rules for when each control is enabled** 📋 Planned, for v1.0.0
- As a **developer**, in order to **write down once when a control should be enabled and have it checked forever**, I would like **a rules file that the control state matrix asserts**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Medium
- **Source:** Plan, Layer 1
- **Acceptance Criteria:**
  - [ ] **Given** `tests/e2e/controlRules.json` with rules such as "Resume is disabled while an intent runs", **then** the matrix spec checks each rule in every state it applies to and names the rule and state that fail.
  - [ ] The first version holds a rule for every primary action in every view: Resume, Park, Approve, the Spec Kit commands, Refresh from GitHub, Save in the editor, the setup and switch buttons, and the release planning actions.
  - [ ] A rule that matches no control fails, so rules cannot rot silently.
- **Dependencies:** US-1702

**US-1704: Static checks for controls and texts** 📋 Planned, for v1.0.0
- As a **developer**, in order to **catch usability faults before the app runs**, I would like **lint rules for accessible controls, explained disabled states and complete translations**.
- **Epic:** EPIC-17
- **Priority:** Medium
- **Complexity:** Small
- **Source:** Plan, Layer 2
- **Acceptance Criteria:**
  - [ ] `eslint-plugin-jsx-a11y` runs in CI on `src/renderer/` with its recommended rules; existing faults are fixed or switched off per line with an `eslint-disable-next-line` comment that gives the reason.
  - [ ] A custom rule flags an element with a `disabled` prop and no `title` or tooltip text.
  - [ ] A scan fails when a key used with `t()` is missing in Swedish or English, or when visible text is written outside `t()`: a JSX text node or `title`, `placeholder` or `aria-label` string that contains a letter, apart from entries in an allowlist file with a reason each.
- **Dependencies:** none

**US-1705: Accessibility scans in every state** 📋 Planned, for v1.0.0
- As a **developer**, in order to **ship an app that works with assistive technology and has readable contrast in the LCARS palette**, I would like **an axe scan of every view in every matrix state**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Medium
- **Source:** Plan, Layer 3
- **Acceptance Criteria:**
  - [ ] **Given** each state, **then** `@axe-core/playwright` scans each view against WCAG 2.2 AA and the spec fails on serious or critical violations.
  - [ ] Each failure is reported with the view, the state, the rule and the element, and filed as a `usability` and `accessibility` issue when it cannot be fixed in the same pull request.
  - [ ] Contrast exceptions for decorative LCARS elements are listed with a reason, never silenced in bulk.
- **Dependencies:** US-1701

**US-1706: The whole app by keyboard** 📋 Planned, for v1.0.0
- As a **developer who prefers the keyboard**, in order to **use every view without a mouse**, I would like **keyboard specs that check focus order, visible focus and dialog keys**.
- **Epic:** EPIC-17
- **Priority:** Medium
- **Complexity:** Medium
- **Source:** Plan, Layer 3
- **Acceptance Criteria:**
  - [ ] **Given** each view, **then** Tab reaches every enabled control in reading order (the order of the page structure, which matches top to bottom, left to right on screen) and focus is visible on each.
  - [ ] **Given** each dialog, **then** focus moves into it when it opens, stays in it, returns where it was when it closes, Escape closes it, and Enter confirms its primary action, except inside a multi-line text field.
  - [ ] **Given** the agent terminal, **then** a key chosen in this story moves focus out of it, and the key is shown in the terminal's tooltip and in `docs/usability/README.md`.
- **Dependencies:** US-1701

**US-1707: Spike: Playwright test agents against the Electron app** 📋 Planned, for v1.0.0
- As a **developer**, in order to **let agents explore the app and write journey tests**, I would like **to know whether Playwright's planner, generator and healer can drive THADEUS, with Claude Code and with opencode**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Small
- **Source:** Plan, Layer 4
- **Acceptance Criteria:**
  - [ ] `npx playwright init-agents` is tried with `--loop=claude` and `--loop=opencode`, with a seed test that launches the built app through `_electron`.
  - [ ] **Given** the seed does not work, **then** an MCP server built on `_electron` (such as `electron-driver`) is tried.
  - [ ] The spike is timeboxed to one day. The result, the setup that works and its limits are written here before US-1708 starts. **Given** neither works, **then** US-1708 is written by hand from the planner's plans or from the plan's journey list.
- **Dependencies:** US-1701

**US-1708: Journey specs with evidence at every step** 📋 Planned, for v1.0.0
- As a **developer**, in order to **prove that every main flow can be finished without a dead end**, I would like **a spec for each of the plan's nine journeys that saves a screenshot and an accessibility snapshot at every step**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Large
- **Source:** Plan, Layer 4
- **Acceptance Criteria:**
  - [ ] **Given** each of the plan's nine journeys (first start; choose a framework and set up AI-DLC; run an intent; park and resume; Spec Kit feature; free flight task; release planning; configuration; error recovery), **then** a spec walks it with stand-in tools and asserts the visible result of every step.
  - [ ] Each step saves a screenshot and an accessibility snapshot under the run's output folder, named by journey and step, for US-1710.
  - [ ] Each spec reports its step and click count, so a journey that grows longer between releases is visible.
  - [ ] The specs pass on macOS and Linux in CI. The pull request `verify` job runs on Linux only today, so this story adds a macOS job for the journey specs.
- **Dependencies:** US-1701, US-1707

**US-1709: Reviewer and challenger agents** 📋 Planned, for v1.0.0
- As a **developer**, in order to **judge whether the flows make sense, not only whether they work**, I would like **a reviewer agent that scores each journey through a persona and a challenger agent that checks its findings**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Medium
- **Source:** Plan, Layer 5
- **Acceptance Criteria:**
  - [ ] The reviewer is given the plan's personas and a rubric of Nielsen's ten heuristics plus LCARS consistency, clarity of Swedish and English copy, and whether a disabled control explains itself. For each step it records what the persona expects next, whether the screen supports it, and findings with severity 0 to 4, evidence and a suggested fix.
  - [ ] The challenger gets the findings and the evidence but not the reviewer's reasoning, rejects what the evidence does not show, and adds what was missed.
  - [ ] Both agents are defined for Claude Code (`.claude/agents/`) and opencode (`.opencode/agents/`) and produce the same output format: one JSON entry per finding with journey, step, persona, heuristic, severity, evidence path and suggested fix.
  - [ ] Confirmed findings are filed as `usability` issues through `gh`, one per finding, with the severity label. **Given** an open issue for the same journey, step and heuristic, **then** a new run comments on it instead of filing a duplicate.
- **Dependencies:** US-1708

**US-1710: The first AI heuristic review** 📋 Planned, for v1.0.0
- As a **developer**, in order to **know where the app is unclear before real users try it**, I would like **the reviewer and challenger to run over all nine journeys and their findings to be triaged**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Medium
- **Source:** Plan, Layer 5
- **Acceptance Criteria:**
  - [ ] **Given** the evidence from US-1708, **then** every journey is reviewed through each persona the plan assigns to it.
  - [ ] Every confirmed finding is an issue; every severity 3 or 4 finding has a story in EPIC-00 or its topic's epic.
  - [ ] `docs/usability/README.md` records the run: date, commit, number of findings per severity, and what the challenger rejected.
- **Dependencies:** US-1709

**US-1711: Think-aloud sessions with real users** 📋 Planned, for v1.0.0
- As a **developer**, in order to **find what agents cannot judge**, I would like **three to five people matching the personas to work through the journeys while thinking aloud**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Medium
- **Source:** Plan, Layer 6
- **Acceptance Criteria:**
  - [ ] At least three people take part, at least two matching the first persona; each session is about forty minutes, covers four or five journeys and is recorded with consent.
  - [ ] Every problem observed is filed as a `usability` issue with the same severity scale, marked as found in a session.
  - [ ] `docs/usability/README.md` records the sessions without naming the participants. Recordings stay out of the repository and are deleted once their findings are filed.
- **Notes:** Decide before this story starts: who the participants are.
- **Dependencies:** US-1710

**US-1712: Meet the usability gate for v1.0.0** 📋 Planned, for v1.0.0
- As a **developer**, in order to **release v1.0.0 with confidence**, I would like **every severity 3 and 4 finding fixed and the plan's gate checked**.
- **Epic:** EPIC-17
- **Priority:** High
- **Complexity:** Large
- **Source:** Plan, Findings register and release gate
- **Acceptance Criteria:**
  - [ ] The control state matrix passes, with every rule in `controlRules.json` met.
  - [ ] No serious or critical axe violation in any state, and every keyboard spec passes.
  - [ ] Every journey spec passes on macOS and Linux.
  - [ ] No open `usability` issue of severity 3 or 4.
  - [ ] A last reviewer and challenger run over the release candidate finds no new severity 3 or 4 issue.
- **Dependencies:** US-1702, US-1703, US-1704, US-1705, US-1706, US-1708, US-1710, US-1711
