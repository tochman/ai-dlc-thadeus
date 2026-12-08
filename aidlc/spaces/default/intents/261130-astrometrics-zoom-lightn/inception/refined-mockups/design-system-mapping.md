# Design system mapping (LCARS)

## Sources
- `mockups.md`; the existing `PulseView.jsx` components and pulse CSS

| Element | Component or token | Notes |
|---|---|---|
| Zoom pills | existing `Pill` component, class `pulse-zoom-btn` | in a `div.pulse-zoom` (`role="group"`), absolutely positioned top-right inside `.pulse-stage` |
| Zoom readout | readout chip styling (dark, LCARS digits) | `data-testid="pulse-zoom-level"`, `aria-live="polite"` |
| Read colour | the colour today's read trace uses (steel) | the same token as the legend `.pulse-key--read` |
| Write colour | the white/text token used for writes | as the legend |
| Delete colour | the coral token used for deletes | as the legend |
| Flash and glow | canvas `shadowBlur` + `shadowColor` from the kind's colour | no new token |
| Cursor | `grab` / `grabbing` on `.pulse-canvas.is-pannable` | CSS only |

Test ids follow `<component>-<role>`: `pulse-zoom-in`, `pulse-zoom-out`, `pulse-zoom-reset`, `pulse-zoom-level`.

New `t()` keys, in both `sv.json` and `en.json`:

| Key | en | sv |
|---|---|---|
| `pulse.zoom.group` | Zoom | Zoom |
| `pulse.zoom.in` | Zoom in | Zooma in |
| `pulse.zoom.out` | Zoom out | Zooma ut |
| `pulse.zoom.reset` | Reset zoom | Återställ zoom |
| `pulse.zoom.level` | {pct} % | {pct} % |

The visible pill text `+`, `-` and `1:1` stays the same in every language. The `aria-label` carries the words.
