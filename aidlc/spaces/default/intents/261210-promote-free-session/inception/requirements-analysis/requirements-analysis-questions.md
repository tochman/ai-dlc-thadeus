# Requirements Analysis Questions: US-1506

Story: `docs/features/epic-15-free-flight.md`, US-1506. The code check found: there is no view called "Insights" (the nearest is Velocity, which already shows a weekly AI share); the Free flight list already shares the intents list's LCARS pieces since US-1507; the agent tab can be filled without sending (`submit: false`).

## Question 1
Where should the free share per week be shown?

A. A new section in the Velocity view, beside the weekly AI share
B. A new Insights view with its own arm
C. In the Free flight view, above the session list
X. Other (please specify)

[Answer]: C

## Question 2
Which new intent or feature counts as "promoted from" the session?

A. The first new intent or feature in the project after the request is sent, whatever tab it came from (simple)
B. Only one whose coding-tool session matches the agent tab the request was sent in (exact, more work)
C. The first one in the project, but only within a time limit (for example 2 hours)
X. Other (please specify)

[Answer]: C (2 hours, the example given)

## Question 3
The intents-list look for the Free flight list was largely done in US-1507. What should this story do about it?

A. Check the frame and spacing against the intents list and fix only what differs
B. Leave the list as it is and tick the criterion as already met
C. Rebuild the list rows so they share one component with the intents list
X. Other (please specify)

[Answer]: A

## Question 4
Where should the promote action be?

A. A button in the session's detail only
B. In the detail and on each row of the list
C. In the detail, and also in the row's context menu
X. Other (please specify)

[Answer]: B
