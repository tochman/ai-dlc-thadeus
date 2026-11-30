# Requirements Analysis Questions: US-0907 Compose Plan Designer

## Q1. [Product] Command bar placement
Where should the command bar appear in the plan designer?

A. Top of the canvas, spanning full width
B. In the side panel, above the defaults
C. Floating at the bottom of the canvas
D. Other (please specify)

[Answer]: B

## Q2. [Developer] Plan arrival detection
How does the designer detect that the composer has written a new plan?

A. File watcher on the plan file (chokidar), same as existing plan reload
B. Poll the plan file every 2 seconds while composing
C. Listen for a custom event from the agent channel
D. Other (please specify)

[Answer]: C

## Q3. [Developer] Before/After toggle scope
The Before/After toggle marks added, removed and changed stages. What visual treatment?

A. Color-coded: green (added), red (removed), yellow (changed) with a toggle to switch views
B. Diff-style: show old plan faded, new plan solid, with inline markers
C. Side-by-side: before on left, after on right
D. Other (please specify)

[Answer]: A

## Q4. [Developer] RECOMPOSED event
How does the designer know when a --skip/--add has been applied?

A. Listen for a chokidar file change on the plan file
B. Listen for a custom RECOMPOSED event from the agent channel
C. Poll the plan file and diff against previous state
D. Other (please specify)

[Answer]: A

## Q5. [Developer] Reduced motion
Under prefers-reduced-motion, the plan appears without animation. What about the Before/After marking?

A. Still shows the marking (color-coded), just no transition animation
B. Shows the marking with instant appearance
C. Other (please specify)

[Answer]: B