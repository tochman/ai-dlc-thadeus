# Interaction spec: Astrometrics HUD legend

## Sources
- `mockups.md` (M1, M2)
- `requirements.md` (FR5–FR7, NFR1, NFR4)

| Trigger | Result |
|---|---|
| Open Astrometrics | Tools panel shows at once. Activity panel shows only once `r && hasTouches`, as the foot bar does today (FR2). |
| Hover, click, drag, wheel, double-click over a panel | Passes through to the canvas (`pointer-events: none`); the ring reacts exactly as without the HUD (FR5). |
| Zoom, pan, tilt | Panels stay fixed in their corners; only the canvas moves (FR5). |
| Stage width drops under 640 px | Compact mode: tags only, key R/W/D. Above 640 px: full rows. Driven by the same ResizeObserver that sizes the stage, no media query on the window (FR7). |
| Stage height short | Tools rows wrap into a second column (grid rows capped) (FR1). |
| Touches arrive or stop | Activity panel appears or goes away; no animation (NFR4). |
| Reduced motion | Same layout; the HUD has no transitions at all, so nothing to switch off (NFR4). |
| Keyboard | No new tab stop; focus order unchanged (NFR1). |
