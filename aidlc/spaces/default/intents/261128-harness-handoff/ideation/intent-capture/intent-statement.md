# Intent Statement — US-0807

## Problem Statement

Developers who use more than one AI coding tool need to move between tools without losing the intent's progress. They want to continue when a tool is unavailable or out of quota, choose a tool that suits the next step, and recover work after an interruption. [desc] [Q1] [Q4]

## Target Customer

The primary customers are solo developers and developers working in teams who use multiple AI coding tools. They need continuity and control when resuming work, plus visibility into handoffs. [Q2] [Q5]

## Success Metrics

| Observable result | Source |
|---|---|
| Resuming in another tool returns to the same stage with decisions and documents intact. | [Q3] |
| Completed work does not need to be repeated. | [Q3] |
| The app identifies which tools parked and resumed the intent. | [Q3] |

## Initiative Trigger

The work was prompted by tool availability or quota limits, the desire to use different tools for different steps, and the lack of tested or visible cross-tool resume. [Q4]

## Initial Scope Signal

- **Workflow-selected:** `feature`. [scope]
- **Product boundary:** The first version should leave out none of the requested cross-tool resume and handoff behavior. [Q8]
- **Workflow direction:** After this stage is complete, retain its findings and change the workflow plan to `express`. [Q8]

## Assumptions & Open Questions

None.
