# Requirements: US-0907 Compose Plan Designer

## Intent analysis

Add a command bar to the visual plan designer that lets the developer compose a plan from a sentence (via AI-DLC's composer) and change a running plan directly (--skip/--add). The designer shows the composed plan arriving on the canvas with a Before/After toggle marking added, removed and changed stages.

## Functional requirements

- **FR1**: A command bar appears in the side panel of the plan designer, above the defaults.
- **FR1.1**: The command bar has a text input and a "Compose" button, also triggered by Cmd/Ctrl+K.
- **FR2**: When the user types a request and presses Compose, the agent tab holds `<command> compose "<request>"`, safely quoted and not submitted.
- **FR3**: When the composer writes an approved plan, the designer detects it via a custom event from the agent channel and shows the plan arriving on the canvas.
- **FR3.1**: A Before/After toggle marks added stages (green), removed stages (red), and changed stages (yellow).
- **FR4**: When the active intent is in flight, toggling stages off sends `<command> --skip a,b` to the agent tab.
- **FR4.1**: Skipped stages show as dashed until a RECOMPOSED event confirms the change.
- **FR4.2**: The RECOMPOSED event is detected via chokidar file change on the plan file.
- **FR5**: The command bar writes no plan file itself; every change goes through AI-DLC.
- **FR6**: Every text goes through `t()` in Swedish and English, in the LCARS look.

## Non-functional requirements

- **NFR1**: Under `prefers-reduced-motion`, the plan appears without animation; the Before/After marking shows with instant appearance.
- **NFR2**: Keyboard and screen reader access for the command bar and toggle.
- **NFR3**: At least 80% line coverage (project floor).

## Constraints

- No new dependencies (uses existing chokidar, agent channel, visx if needed)
- Command bar only writes to the agent terminal, never to plan files directly
- Follows EPIC-14 rule: one value decides the view set, no general plugin system

## Assumptions

- US-0906 (visual plan designer) is released and provides the canvas, side panel, and stage nodes
- US-0509 (change a running plan from intent detail) provides the --skip/--add mechanism
- The agent channel (US-0213/US-0214) provides the custom event for plan arrival

## Out of scope

- Free-form workflow builder (only framework-allowed stages)
- Spec Kit plan composition (AI-DLC adapter first)
- Video recording of replay

## Open questions

- None.