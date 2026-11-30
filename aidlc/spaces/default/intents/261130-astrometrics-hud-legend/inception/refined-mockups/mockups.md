# Refined mockups: Astrometrics HUD legend (US-0423)

## Sources
- `ideation/rough-mockups/wireframes.md` (W2, W3, Accessibility)
- `ideation/rough-mockups/user-flow.md`
- `inception/requirements-analysis/requirements.md` (FR1–FR7, NFR1–NFR4)

## M1 Wide window (FR1–FR6)

```
+--------------------------------------------------------------------------+
| [readouts]                                     [focus picker] [zoom - + 1:1] |
|                                                                          |
|                        .  *     ___----___      .                        |
|                  *         /              \        *                    |
|                           |      RING      |                            |
|                 .          \              /           .                 |
|                              ---______---                               |
| ┌ TOOLS                                          LAST 15 MINUTES ┐       |
| │ CLD Claude Code     KRO Kiro                  ▁▂▅▃▁▁▇▂▁▃▅▂▁    │       |
| │ OPN opencode        CUR Cursor                ■ READ ■ WRITE ■ DELETE │ |
| └ CDX Codex           CPL Copilot   UNK Unknown                    ┘     |
+--------------------------------------------------------------------------+
```

- Stage: `.pulse-stage` fills the whole field; no bar under it (FR4).
- Tools panel (`.pulse-hud.pulse-hud--tools`), bottom-left, 12 px in from the stage edges. Amber 1 px left and top-left corner bracket (`::before`, 14 px arms). Title `TOOLS` 10 px, uppercase, `--amber`. Rows 11 px: tag in its harness colour (no fill), name in `--slate-5`. CSS grid, `grid-auto-flow: column`, rows capped so a short panel wraps into a second column (FR1).
- Activity panel (`.pulse-hud.pulse-hud--activity`), bottom-right, mirrored: steel 1 px right bracket, title `LAST 15 MINUTES` in `--steel-text`, the existing `<Bars>` (width 200 px, height 28 px), then the key: 8 px outlined squares in the read/write/delete colours with the word after (FR2).
- No backgrounds, no pill fills; the stars show through (FR3).
- Both panels: `position: absolute; pointer-events: none` inside the stage (FR5).

## M2 Narrow window, stage under 640 px wide (FR7)

```
| ┌ TOOLS                      LAST 15 MIN ┐ |
| │ CLD OPN CDX KRO           ▁▂▅▃▁▇▂▁     │ |
| └ CUR CPL UNK               ■R ■W ■D     ┘ |
```

- Tags only; names hidden visually (`.pulse-hud--compact` hides `.pulse-hud-name`). Each row keeps `title` = name and the name in its accessible text.
- Key shows the short letters from `pulse.kindShort.*`.

## Ring radius (FR6)

The scene's radius takes a bottom inset equal to the taller panel's height plus 12 px, so the ring and its labels end above the HUD. The ResizeObserver that subtracted the legend row (US-0063 FR1) now measures the panels instead of the row under the stage.
