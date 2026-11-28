# Intent Capture Questions

## Sources
- [desc] Initial description: "US-0807: Start an intent in one harness, park it, and pick it up in another, as planned for release v0.3.32."
- [scope] Workflow-selected scope: `feature`.

## Q1. [Product] Problem to solve
What problem should this work solve for someone using more than one AI coding tool? The story points to moving work to the tool that fits the next step or continuing when one tool is out of quota.

- A. Keep the same work moving when a preferred tool is unavailable or out of quota
- B. Choose the tool best suited to each next step while preserving continuity
- C. Make work started in one tool recoverable in another after interruption
- D. All of these
- E. Not yet defined
- X. Other (please specify)

[Answer]: D. All of these

## Q2. [Product] Primary customer and pain
Who is the primary person experiencing this problem, and what is the main pain? The story describes developers using more than one harness.

- A. A solo developer who switches tools and risks losing their place
- B. A developer on a team that shares or hands off work between tools
- C. Both solo developers and teams
- D. Not yet defined
- E. Not applicable
- X. Other (please specify)

[Answer]: C. Both solo developers and teams

## Q3. [Product] Success measures
What observable result would show that moving an intent between tools works well? Choose any that matter.

- A. Resume reaches the same stage and retains its decisions and documents
- B. The person does not have to repeat completed work
- C. The app clearly identifies which tool parked and resumed the intent
- D. Not yet defined
- E. No additional success measure beyond the story's acceptance criteria
- X. Other (please specify)

[Answer]: A, B, C

## Q4. [Product] Initiative trigger
What prompted this work now?

- A. A tool was unavailable or out of quota and work needed to continue elsewhere
- B. The person wanted to use different tools for different steps
- C. A handoff exposed that cross-tool resume is not tested or visible
- D. Not yet defined
- E. No single trigger; this is a planned harness capability
- X. Other (please specify)

[Answer]: A, B, C

## Q5. [Product] Stakeholders and interests (select all that apply)
Who is affected by this capability, and what does each care about?

- A. The developer starting and resuming the intent: continuity and control
- B. Teammates who need to understand the intent's history: visibility of the handoff
- C. Project owners: consistent setup across configured tools
- D. Not identified
- E. No one beyond the person using the app
- X. Other (please specify)

[Answer]: A, B, C

## Q6. [Product] Scope and priority decisions
Who decides which parts of this work are included and in what order?

- A. The product owner decides; developers advise on feasibility
- B. The developer using the app decides
- C. The project team decides together
- D. Not yet defined
- E. Not applicable
- X. Other (please specify)

[Answer]: B. The developer using the app decides

## Q7. [Product] Communication
Is there a communication or reporting expectation for this work or its delivery?

- A. No additional communication requirement
- B. Report progress at each workflow approval point
- C. Share a written summary when the feature is ready
- D. Not yet defined
- E. Not applicable
- X. Other (please specify)

[Answer]: E. Not applicable

## Q8. [Product] First-version boundary
What should this first version leave out? The workflow scope is already set to `feature`; this asks only about the product boundary.

- A. Support beyond Claude Code and opencode for the first version
- B. Resuming work that was not recorded in the shared `aidlc/` workspace
- C. Changes to Cost, Velocity, or Activity attribution beyond identifying each harness's contribution
- D. Nothing from the requested cross-harness resume and handoff behavior
- E. Not yet defined
- X. Other (please specify)

[Answer]: D. Nothing from the requested cross-harness resume and handoff behavior

Additional direction from the person: "when we are done with this stage, we want to keep the findings but change plan to express."

## Consolidated Summary Confirmation

- The problem includes keeping work moving when a tool is unavailable or out of quota, choosing the best tool for each step, and recovering work across tools. [Q1]
- The primary users include both solo developers and teams; the concerns are continuity, control, and handoff visibility. [Q2] [Q5]
- Success means resuming at the same stage with decisions and documents intact, avoiding repeated work, and clearly identifying which tools parked and resumed the intent. [Q3]
- The work was prompted by tool availability or quota limits, tool choice by step, and the lack of tested or visible cross-tool resume. [Q4]
- The developer using the app decides scope and priority. [Q6]
- No one else influences scope and priority. [Q9]
- No additional communication or reporting requirement applies. [Q7]
- The first version should leave out none of the requested cross-tool resume and handoff behavior. [Q8]
- After this stage is complete, retain its findings and change the workflow plan to `express`. [Q8]

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct

## Q9. [Product] Influencers on scope and priority
You identified the developer using the app as the person who decides scope and priority. Does anyone else influence those decisions?

- A. Teammates working on the same intent
- B. A project owner
- C. A product owner
- D. Not identified
- E. No one else
- X. Other (please specify)

[Answer]: E. No one else
