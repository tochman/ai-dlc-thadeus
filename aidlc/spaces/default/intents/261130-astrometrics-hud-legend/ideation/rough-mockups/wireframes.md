# Wireframes: Astrometrics legend as a HUD (US-0423)

## Sources
- `docs/features/epic-04-branding-and-desktop.md` → US-0423 (acceptance criteria) [desc]
- `ideation/rough-mockups/rough-mockups-questions.md` (answer A: split bottom corners, brackets and thin lines, tags only when narrow) [Q1]
- `src/renderer/PulseView.jsx` (today's `pulse-foot` bar and `pulse-harness-legend` row)
- Screenshot 2026-11-30 22.05.59

One screen changes: the Astrometrics view. Readouts (top-left), Activity Focus picker and zoom block (top-right), ring, flashes and callout stay as they are.

## W1. Today (for reference)

```
+-- ASTROMETRICS ----------------------------------- LIVE · 2 AGENTS [< BACK] -+
| LAST MINUTE 51 |                                    ACTIVITY FOCUS [All v] |
| FILES      110 |            .---------------.                  [+][-][1:1] |
|                |           (   ring, tilted  )                             |
|                |            '---------------'                              |
| LAST 15 MINUTES  ▁▁ ▇▇ ▁▁                         ■ READ □ WRITE ■ DELETE  |  <- bar 1
| [CLD] CLAUDE CODE [OPN] OPENCODE [CDX] ... [UNK] UNKNOWN                    |  <- bar 2
+-----------------------------------------------------------------------------+
```

## W2. HUD in the bottom corners

```
+-- ASTROMETRICS ----------------------------------- LIVE · 2 AGENTS [< BACK] -+
| LAST MINUTE 51 |                                    ACTIVITY FOCUS [All v] |
| FILES      110 |                                                [+][-][1:1] |
| BUSIEST  ...   |            .-------------------.                          |
|                |           /   ring, tilted,     \                         |
|                |          |    taller now         |                        |
|                |           \                     /                         |
|                |            '-------------------'                          |
| ┌ TOOLS                                              LAST 15 MINUTES ┐     |
| CLD  CLAUDE CODE                                     ▁▁ ▂▂ ▇▇ ▁▁ ▃▃        |
| OPN  OPENCODE                                  ■ READ  □ WRITE  ■ DELETE   |
| CDX  CODEX   KRO  KIRO                                                     |
| CUR  CURSOR  CPL  COPILOT                                                  |
| UNK  UNKNOWN                                                               |
| └                                                                    ┘     |
+-----------------------------------------------------------------------------+
```

- **Tools panel, bottom-left:** an amber L-bracket top and bottom, the title `TOOLS` small and uppercase, then one tool per line: its tag in its colour, its name in dim text. Two columns when the panel is short of height.
- **Activity panel, bottom-right:** a steel-blue bracket, the title `LAST 15 MINUTES`, the bars, and the READ / WRITE / DELETE key under them in their colours.
- No filled bars or pill backgrounds; thin 1 px lines; the stars show through.
- Both old bars are gone; the stage fills the whole field, so the ring gets their height.
- The panels are HTML laid over the canvas with `pointer-events: none`: they stay put while the ring zooms, pans and tilts, and never take a hover, drag or click from it.
- The ring's radius leaves room for the panels, so the HUD never covers the ring, its labels or the callout. The activity panel shows only when there are touches, as the bar does today.

## W3. Narrow window

```
| ┌ TOOLS                             LAST 15 MIN ┐ |
| CLD OPN CDX KRO                      ▁▁ ▇▇ ▁▁     |
| CUR CPL UNK                    ■ R  □ W  ■ D      |
| └                                             ┘   |
```

- Tags only; each tag keeps its name as a `title` tooltip and in the accessible name.

## Accessibility
- h1 stays the view title; the tools panel is a list with the existing `aria-label` (`pulse.harnessLegend`); the activity key stays `aria-hidden` as today; no keyboard entry point (nothing to operate).
