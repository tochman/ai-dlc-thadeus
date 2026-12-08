**Collaborator:** aidlc-product-agent

# Requirements: US-0511 Go back here, US-0512 Fix this

## Intent analysis

The developer wants to send work back to the agent from the place where they see the problem, without typing commands themselves. There are two ways in. **Go back here** (US-0511) reruns from a stage with a new instruction. **Fix this** (US-0512) hands over a NOT-READY finding or a logged error. In both cases the app only types a line into the agent tab. It never submits the line and never changes AI-DLC itself, which keeps the jump in `aidlc-jump.ts` and logs it as `STAGE_JUMPED`. Both stories ship in v0.3.35, each in its own squash-merged pull request into `release/v0.3.35`. US-0511 goes first.

Depth: Standard. The scope is clear and covers several components in the renderer only. The one unknown is the jump command form, and FR1 settles it with a spike.

## Functional requirements

### Shared

- **FR0** A `useAgentAvailability` hook says whether the agent tab can take a typed line. When it cannot, the hook gives the same reason Resume gives, from the existing `workBlockOf` and `blockReason` and the missing-command check. ResumeButton uses the hook too, so the words cannot drift apart. [desc]
- **FR0.1** `quoted()` moves from `src/shared/planChange.js` into its own module under `src/shared/`. All current callers keep working (PlansView, PlanChange, PlanDesigner). [desc]

### US-0511 Go back here

- **FR1** A spike confirms the working jump command form on Claude Code and opencode: `--stage` and `--unit` with free text, or AI-DLC's `redo`/`jump` choice. Its result goes into US-0511's notes before the build starts. [desc]
- **FR2** A stage that is done, waiting or running offers Go back here. A skipped stage does not offer it. [desc]
- **FR3** The action opens a dialog with a field for the instruction and a preview of what will be redone. On confirm, the agent tab holds the line for that stage and that instruction, without Enter. [desc]
- **FR3.1** In a Construction stage with one chosen unit, the line names only that unit, and the preview lists only that unit's later artifacts. [desc]
- **FR3.2** The preview is labelled as the app's expectation, not AI-DLC's decision. [desc]
- **FR4** When the agent is busy, waiting for an answer, or has no AI-DLC command, the action cannot be used, and it gives the FR0 reason. [desc]
- **FR5** The instruction is typed as one quoted argument: quotes, backslashes and line breaks are made safe by `quoted()`. [desc]
- **FR6** When a `STAGE_JUMPED` for that stage arrives within 10 minutes of the confirm, a notice lists the invalidated artifacts named in the event. If the event names none, no notice shows. [desc]

### US-0512 Fix this

- **FR7** Each standing NOT-READY finding in the Review tab has a Fix this button. It types a request naming that round's `reviews/review-NN.md`, with a two-digit round number (`review-01.md`, `review-10.md`), without Enter. [desc]
- **FR7.1** If that round's file is missing, the newest review file in the folder is used. If there is none, the line has no path and the tooltip says so. [desc]
- **FR8** An `ERROR_LOGGED` row in the Timeline has a Fix this button. It types one line, with the error cleaned to a single line and cut to 300 characters. [desc]
- **FR9** Open the review opens the review file in the artifact reader. [desc]
- **FR10** Fix this cannot be used while the agent is busy or waiting, and it gives the FR0 reason. [desc]
- **FR11** The path rule (FR7, FR7.1) and the text cleaning (FR8) are pure helpers in `src/shared/fixRequest.js`, with tests. [desc]

## Non-functional requirements

- **NFR1** Every user-facing text goes through `t()`, with the same keys in `sv.json` and `en.json`. [memory:team]
- **NFR2** All new UI follows the LCARS look. Buttons carry kebab-case `data-testid`s shaped `<component>-<role>`. [memory:project]
- **NFR3** No control character reaches the agent line. Nothing is ever submitted for the developer. [desc]
- **NFR4** TDD: a failing test comes before the code. Line coverage stays at or above 80%, and ESLint and Prettier stay clean. [memory:project]

## Constraints

- Renderer and shared code only. The changes add no IPC channel and no AI-DLC change.
- Two pull requests into `release/v0.3.35`: `feat/US-0511` first, then `feat/US-0512`, rebased on it.

## Assumptions

- `useAgentAvailability` wraps the existing `workBlockOf`, `blockReason` and `missingCommandReason` in `ResumeButton.jsx`. Reason: that is "the same words as Resume" already. [assumption]
- The review path rule reuses or replaces `reviewFile()` in `StoryComments.jsx`, so there is one rule. [assumption]
- The invalidated artifacts in FR6 come from the `STAGE_JUMPED` event's own fields. If the spike shows the event carries none, the notice does not show, as FR6 already says. [assumption]

## Out of scope

- A Fix this marker in the waterfall. It comes with US-0305.
- Submitting the line, and any change to how AI-DLC jumps.

## Open questions

- Which jump command form to use. FR1's spike answers this in Code Generation, before the build.
