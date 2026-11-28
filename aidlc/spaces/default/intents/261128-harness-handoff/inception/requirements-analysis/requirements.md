# Requirements — US-0807

## Intent Analysis

Developers need to move an AI-DLC intent between configured harnesses without losing progress, repeating completed work, or obscuring which tools handled the work. The feature covers both directions between supported harnesses and resumption from a parked stage, including a mid-stage handoff. [desc] [Q1] [Q2]

## Functional Requirements

- **FR1 — Resume through configured harnesses.** The app shall offer resume in every harness configured for the project, including custom terminal commands. A custom command shall have an associated AI-DLC resume invocation; if none is available, the app shall identify the setup gap and leave the intent parked. [Q1] `docs/features/epic-08-harnesses.md`, US-0807 acceptance criteria.
- **FR2 — Preserve workflow position and work.** Resuming a parked intent in another harness, in either direction, shall continue from the recorded stage and retain its state, decisions, answers, and stage documents. Completed work shall not be repeated. The same behavior shall hold when the parked stage is mid-stage, not only between stages. `docs/features/epic-08-harnesses.md`, US-0807 acceptance criteria; [Q3] from Intent Capture.
- **FR3 — Require a safe handoff.** The person shall park the intent before resuming it in another harness. If the source harness is still working, the app shall block the handoff, explain that the source work must stop and the intent must be parked, and leave the intent unchanged. [Q2]
- **FR4 — Offer a destination harness.** The Resume button and agent dialog shall offer the person a way to resume a parked intent in each configured harness. Unsupported or unavailable resume invocations shall be identified rather than silently sent to a terminal. `docs/features/epic-08-harnesses.md`, US-0807 acceptance criteria; [Q1]
- **FR5 — Show and record harness switches.** After a cross-harness resume, the intent shall show a one-line status naming the harness that parked it and the harness that resumed it. The audit timeline shall retain a record of each switch. [Q4] `docs/features/epic-08-harnesses.md`, US-0807 acceptance criteria.
- **FR6 — Attribute work to its harness.** Cost, Velocity, and Activity shall attribute each harness's contribution to that harness for the intent. This builds on opencode activity support delivered in US-0058. `docs/features/epic-08-harnesses.md`, US-0807 acceptance criteria; `docs/features/epic-00-fixes.md`, US-0058.
- **FR7 — Keep the interface consistent.** All new user-facing text shall use the existing translation system in Swedish and English, and new UI shall follow the LCARS interface. Project rules in `aidlc/spaces/default/memory/project.md`.

## Non-Functional Requirements

- **NFR1 — State integrity.** In every successful resume scenario, the recorded stage, decisions, answers, and stage documents shall match their state at park; completed work shall not be repeated. A blocked or failed handoff shall make no change to the parked intent. [Q2] `docs/features/epic-08-harnesses.md`, US-0807 acceptance criteria.
- **NFR2 — Handoff audit consistency.** Every completed cross-harness switch shall have one audit record naming its source and destination harnesses; the intent's one-line status shall agree with the latest recorded switch. [Q4]
- **NFR3 — Accessible, localized controls.** Every new visible string shall have matching Swedish and English translations through `t()`. Resume controls shall be keyboard reachable, and status shall not be communicated by color alone. Project rules in `aidlc/spaces/default/memory/team.md` and `project.md`.

## Constraints

- The app is a local Electron desktop application; intent state and audit records live in the project's shared `aidlc/` workspace. `aidlc/spaces/default/codekb/aidlc-dash/business-overview.md` and `architecture.md`.
- The first-class harnesses include Claude Code and opencode; US-0807 explicitly extends resume to every configured harness, including custom terminal commands. [Q1]
- US-0058 is delivered in v0.3.32 and is a dependency for per-harness activity attribution. `docs/features/epic-00-fixes.md`, US-0058.

## Assumptions

- A custom terminal command can be paired with an AI-DLC resume invocation. If it cannot, the app reports that limitation and does not unpark the intent. [Q1]
- A handoff is complete only after the source work is no longer active and the intent has been explicitly parked. [Q2]

## Out of Scope

- Resuming work that is not recorded in the shared `aidlc/` workspace. This was not excluded by the person; it remains outside this feature's stated shared-record workflow. [Q8 from Intent Capture]

## Open Questions

None.
