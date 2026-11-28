# Requirements Analysis Questions

## Sources
- [desc] Initial description: "US-0807: Start an intent in one harness, park it, and pick it up in another, as planned for release v0.3.32."
- [scope] Workflow-selected scope: `express`.

## Q1. [Product] Harness support boundary
The story names Claude Code and opencode, and also says “another set-up harness.” Which harnesses should cross-harness resume support cover in this release?

- A. Claude Code and opencode in both directions only
- B. Claude Code and opencode, plus any other set-up harness with built-in resume support
- C. Every set-up harness, including custom terminal commands
- D. Not yet defined
- E. Not applicable
- X. Other (please specify)

[Answer]: C. Every set-up harness, including custom terminal commands

## Q2. [Product] Handoff while a harness is active
Cross-harness resume must preserve work. What should the app do if someone tries to move an intent before the source harness has finished its turn or parked the intent?

- A. Require the person to park the intent first; block resume while the source harness is still working
- B. Allow handoff after the source agent is stopped, even if the workflow has not recorded a formal park
- C. Allow both harnesses to work on the intent at once, with a warning
- D. Not yet defined
- E. Not applicable
- X. Other (please specify)

[Answer]: A. Require the person to park the intent first; block resume while the source harness is still working

## Q3. [Product] Handoff visibility
The app should identify which harness parked and resumed an intent. Where should the one-line handoff status appear?

- A. On the intent detail view only
- B. In both the intent list and intent detail view
- C. In the audit timeline only
- D. Not yet defined
- E. Not applicable
- X. Other (please specify)

[Answer]: C. In the audit timeline only

## Q4. [Product] Resolve handoff visibility conflict
The US-0807 acceptance criterion says the app shows the harness switch “in one line on the intent” and records it in the audit log. Your Q3 answer says “In the audit timeline only.” Which should the v0.3.32 requirements follow?

- A. Keep both: show the one-line status on the intent and record the switch in the audit timeline
- B. Change the requirement: show the switch in the audit timeline only, with no separate status on the intent
- C. Not yet decided
- D. Not applicable
- X. Other (please specify)

[Answer]: A. Keep both: show the one-line status on the intent and record the switch in the audit timeline
