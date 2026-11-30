# Requirements Analysis Questions: US-0305 Waterfall View

## Q1. [Product] Tab placement
The Waterfall is a new tab in the intent detail view. Where should it appear in the tab order, and what should its label be?

A. After "Timeline", before "Units" — label "Waterfall"
B. After "Units", before "Cost" — label "Waterfall"
C. After "Cost", before "Velocity" — label "Waterfall"
D. Other placement or label (please specify)

[Answer]: B

## Q2. [Product] Live update mechanism for running bars
Running bars grow live while a stage is in progress. How should the view detect progress?

A. Poll `detail.spans` on a 2-second interval while the intent is in flight
B. Re-fetch spans when the file watcher fires `project:changed` (same as Timeline)
C. Both: watcher-driven with a 1-second polling fallback for smooth growth
D. Other (please specify)

[Answer]: B

## Q3. [Product] Cost track when no token readings exist
Some intents have no recorded token readings (finished before v0.2.7, or ran while the app was closed). What should the cost track show?

A. Hide the cost track entirely when no readings exist
B. Show the track with a "No cost data" placeholder and a link to rebuild from transcripts (US-0215)
C. Show the track as empty with a tooltip explaining why
D. Other (please specify)

[Answer]: A

## Q4. [Developer] Pause folding threshold
The AC folds pauses longer than 30 minutes. What about shorter gaps between events?

A. Show all gaps as-is (no folding) — simpler, but long pauses dominate the axis
B. Fold only pauses over 30 minutes; show shorter gaps at their real length
C. Fold pauses over 5 minutes; show shorter gaps at their real length
D. Other threshold or behavior (please specify)

[Answer]: B

## Q5. [Developer] Event-to-Timeline navigation
When the user clicks an event in the waterfall panel, the Timeline tab opens with that row expanded. How should the selected event be identified?

A. Pass the event's stable key (source file + position) via URL state or tab param
B. Pass the event's timestamp and let Timeline find the nearest row
C. Pass both key and timestamp as fallback
D. Other (please specify)

[Answer]: A

## Q6. [Developer] Empty state
What should the Waterfall tab show when an intent has no spans (e.g., no audit events yet)?

A. "No timeline data yet" message with a spinner if the intent is in flight
B. "No timeline data yet" message, no spinner
C. Redirect to the Timeline tab automatically
D. Other (please specify)

[Answer]: B

## Q7. [Developer] Reduced motion
Under `prefers-reduced-motion`, what should change?

A. Disable all animation; bars appear instantly at their final width; no breathing effect on running bars
B. Keep bars static but allow the live growth (no transition animation, just instant width updates)
C. Other behavior (please specify)

[Answer]: B