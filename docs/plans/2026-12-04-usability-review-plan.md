# Usability review before v1.0.0: plan

4 December 2026 · Thomas Ochman

## Summary

Before v1.0.0, THADEUS needs a comprehensive usability review. It must show that every control is enabled or disabled at the right time, that each flow is understandable to someone who has not built the app, and that the interface feels seamless and consistent in the LCARS look. The review should be automated as far as it honestly can be, repeatable on every release after 1.0.0, and end in a findings register that feeds stories into the epics.

The plan has six layers, ordered from fully mechanical to fully human. The first four run in CI on every pull request once built; the fifth runs on demand with AI agents; the sixth is a short round with real people. Each layer catches what the one before it cannot.

| Layer | What it proves | How | Automation |
| --- | --- | --- | --- |
| 1. Control state matrix | Every button is enabled, disabled and explained in the right states | Playwright drives the built app through a matrix of fixture states and records every control's accessibility state | Full, in CI |
| 2. Static checks | Controls and texts follow the rules in the source | ESLint rules and a source scan | Full, in CI |
| 3. Accessibility and keyboard | Names, roles, focus, contrast and keyboard paths work | `@axe-core/playwright` and keyboard specs in each state | Full, in CI |
| 4. Journeys | The main flows can be completed without dead ends | Playwright specs per journey with stand-in tools, written with help from Playwright's test agents | Full once written |
| 5. AI heuristic review | Flows are understandable and consistent | Agents walk the journeys from screenshots and accessibility snapshots, score them against usability heuristics, and a second agent challenges the findings | On demand, per release |
| 6. People | Real users understand it | Three to five think-aloud sessions on the same journeys | Manual, once before 1.0.0 |

## What the repository already gives us

The end to end suite in `tests/e2e/` already launches the built app through Playwright's `_electron`, with its own user data folder per test, fixture projects under `tests/fixtures/` (an AI-DLC project, a plain folder and more) and stand-in tools that answer for `aidlc`, `claude`, `opencode`, `specify` and `gh` without running the real ones (`standInTools.js`). Controls carry `data-testid` attributes, disabled states are set in JSX (`disabled={busy}` and similar, in 37 renderer files), and `Lcars.jsx` already wraps titled controls in a `Tooltip`. Every text goes through `t()` with Swedish and English locales in `src/shared/locales/`.

That foundation means the review does not need a new test stack. It needs a state matrix, a few rules, and agents on top.

## Layer 1: the control state matrix

The question "is every button enabled or disabled at the right time" is a question about states, so the review starts by naming them. A state is a combination of conditions the app can be in, each reproducible with a fixture and stand-in tools.

| Dimension | Values |
| --- | --- |
| Project | none, AI-DLC, Spec Kit, plain folder (free flight), broken project file |
| Work | idle, intent running, waiting for an answer, waiting for approval, parked |
| Agent | no agent tab, Claude Code running, opencode running, agent busy |
| Tools | all present, one missing, not signed in |
| Git | clean, dirty, behind `main`, offline remote |
| Window | 1280 wide, 1600 wide, smallest supported size |

Not every combination is meaningful, so the matrix uses pairwise selection: every pair of values appears in at least one state, which keeps the count near forty instead of thousands. A spec named `controlMatrix.spec.js` opens the app in each state, visits every view, and for every button, link, pill and input records its test id, accessible name, visibility, enabled state and tooltip text. It writes the result to a JSON file and a readable table.

Three checks run on that data. First, a snapshot comparison: the matrix is committed, and any change in which control is enabled in which state fails the test until a person accepts it, the same way Playwright's `toMatchAriaSnapshot` and screenshot baselines work. That turns accidental enablement changes into visible review items. Second, rules that need no baseline: every disabled control has a tooltip that says why, every enabled control has an accessible name, no two visible controls share a name in the same view, and no control is enabled while the action it triggers is already running. Third, an expectations file, `tests/e2e/controlRules.json`, where the person states rules such as "Resume is disabled while an intent runs" or "Park is hidden for a parked intent". Those become assertions, so the intended behaviour is written down once and checked forever.

## Layer 2: static checks

Some problems are cheaper to catch in the source than in the running app. `eslint-plugin-jsx-a11y` catches missing labels, click handlers on non-interactive elements and similar faults. A small custom ESLint rule flags any element with a `disabled` prop and no `title` or tooltip text, since a disabled button with no explanation is the most common usability fault in this kind of app. A source scan confirms that every key used with `t()` exists in both Swedish and English, and that no visible text is written outside `t()`.

## Layer 3: accessibility and keyboard

In every matrix state, `@axe-core/playwright` scans each view against WCAG 2.2 AA and fails on serious and critical violations. Contrast deserves particular attention, since the LCARS palette uses saturated colours on black. Keyboard specs check that every view can be used without a mouse: Tab reaches every control in a sensible order, focus is always visible, Escape closes every dialog, and Enter confirms the primary action. These checks also serve users who rely on screen readers, and they make the app easier for agents to drive in layer 5.

## Layer 4: journeys

A journey is a task a user comes to THADEUS to do, from start to finish. The first set covers the paths a new user walks:

1. First start: health check, missing tool, sign in, open a project.
2. Choose a framework for a new folder and set up AI-DLC with a preview.
3. Start an intent, answer a question, approve a stage, follow the timeline.
4. Park and resume an intent; compact the context when it grows.
5. Set up Spec Kit and run a feature through its commands.
6. Give a free flight task and find it again in the Free flight view.
7. Plan stories into a release and refresh from GitHub with local work in progress.
8. Change configuration: model per agent, cost rules, framework switch.
9. Recover from errors: a broken project file, a tool that fails, an offline remote.

Each journey becomes a Playwright spec that uses stand-in tools, asserts the visible result of every step, counts the steps and clicks, and saves a screenshot and an accessibility snapshot at each step for layer 5. A journey that cannot be finished, or that needs a step the screen does not suggest, is a finding.

Playwright ships three test agents for this kind of work: a planner that explores an app and writes a Markdown test plan, a generator that turns the plan into test files, and a healer that repairs failing tests. `npx playwright init-agents` generates their definitions for Claude Code (`--loop=claude`) and for opencode (`--loop=opencode`), so both harnesses we use can run them. They are built around Playwright MCP, which drives a browser. Driving an Electron app needs either a seed test that launches the app through `_electron`, which the planner can start from, or an MCP server built on `_electron` such as `electron-driver`. A short spike should confirm which works before the journeys are written; the fallback is to write the specs by hand from the agents' plans.

## Layer 5: AI heuristic review

Layers 1 to 4 prove that the app behaves as specified. They cannot tell whether the specification makes sense to a user. Layer 5 uses AI agents to judge that, from the screenshots and accessibility snapshots the journeys produce.

A reviewer agent walks each journey step by step in the role of a defined persona, for example a developer who knows Git well but has never used AI-DLC, and records at each step what the persona would expect to do next and whether the screen supports it. It scores each step against Nielsen's ten usability heuristics, plus three of our own: LCARS consistency, clarity of Swedish and English copy, and whether a disabled control explains itself. Each finding gets a severity from 0 to 4, the step and screenshot it concerns, and a suggested fix.

A second agent, a challenger that has not seen the reviewer's reasoning, then reviews the findings against the same screenshots, rejects those it cannot reproduce from the evidence, and flags what the reviewer missed. This keeps the review from grading itself and cuts the noise that AI reviews tend to produce. Both agents are defined once and stored for Claude Code (`.claude/agents/`) and opencode (`.opencode/agents/`), so the review runs in either harness. The review can also run as an AI-DLC intent, with the quality agent leading and the product lead agent as reviewer, which gives it the usual record and approval gates.

The honest limit of this layer is that agents judge pictures and trees, not experience. They are good at inconsistency, unclear copy, missing feedback and dead ends; they are weak at judging whether a flow feels slow or whether a term means something to a real user. That is what layer 6 is for.

## Layer 6: people

Before 1.0.0, three to five people who match the personas each work through four or five journeys while thinking aloud, on a recorded screen. Their sessions are short, about forty minutes each, and the findings go into the same register with the same severity scale. Research on small usability tests suggests that five users find most of the serious problems in a flow, which is enough for a release gate.

## Findings register and release gate

All layers write to one register, `docs/usability/findings.md`, one row per finding: id, layer, journey or view, severity, evidence, status and the story that fixes it. Findings of severity 3 and 4 become stories in EPIC-00 or in the topic's own epic; lower ones are batched.

The gate for v1.0.0 is:

- The control state matrix passes, with every disabled control explained and every rule in `controlRules.json` met.
- No serious or critical axe violations in any matrix state, and every keyboard spec passes.
- Every journey spec passes on macOS, Windows and Linux.
- No open finding of severity 3 or 4 from layers 5 and 6.

## Rollout

| Step | Delivers | Depends on |
| --- | --- | --- |
| 1 | State dimensions, fixtures for each, pairwise state list | Existing e2e setup |
| 2 | `controlMatrix.spec.js`, the committed matrix and the rules without baseline | Step 1 |
| 3 | ESLint `jsx-a11y`, the disabled explanation rule, the locale scan | none |
| 4 | axe and keyboard specs per state | Step 1 |
| 5 | Spike: Playwright test agents against Electron, with Claude Code and opencode | none |
| 6 | Journey specs with step screenshots and snapshots | Steps 1 and 5 |
| 7 | Reviewer and challenger agents, personas, heuristic rubric, first review run | Step 6 |
| 8 | Think-aloud sessions and the final gate check | Step 7 |

## Open questions

- [ ] Which personas matter most for 1.0.0: a solo developer new to AI-DLC, a team lead following others' work, or someone who only uses free flight?
- [ ] What is the smallest window size THADEUS supports?
- [ ] Should the findings register live in the repository or as GitHub issues with a `usability` label?
- [ ] Who are the three to five people for layer 6?

## Sources

- [Playwright Test Agents](https://playwright.dev/docs/test-agents)
- [Playwright accessibility testing with axe](https://playwright.dev/docs/accessibility-testing)
- [Playwright MCP: explore and test](https://playwright.dev/agents/playwright-mcp-explore-and-test)
- [electron-driver, an MCP server for Electron apps](https://mcpservers.org/vi/servers/mesomya/electron-driver)
