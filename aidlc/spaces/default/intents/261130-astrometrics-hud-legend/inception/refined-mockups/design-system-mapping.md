# Design system mapping (LCARS)

## Sources
- `mockups.md`; `src/renderer/theme.css` tokens; current `PulseView.jsx` legend markup

| Element | Class or token | Notes |
|---|---|---|
| Panel shell | `.pulse-hud` + `--tools` / `--activity` | absolute in `.pulse-stage`, `pointer-events: none`, no background |
| Tools bracket and title | `--amber` | 1 px lines |
| Activity bracket and title | `--steel-text` | 1 px lines |
| Harness tag colours | the existing `.pulse-harness--<id>` colours (`--slate-5`, `--steel`, `--coral`, `--slate-4`, `--coral-soft`) | used as text colour, not as fill |
| Tool name | `--slate-5`, `var(--font-head)` 11 px uppercase | |
| Bars | existing `<Bars>` and `.pulse-bars rect.is-*` fills | unchanged |
| Key squares | `.pulse-key--read/write/delete` | turned into 1 px outlines |
| Removed | `.pulse-foot`, `.pulse-foot-label`, `.pulse-harness-legend`, filled `.pulse-harness` pills | CSS and markup deleted |

Test ids (`<component>-<role>`): `pulse-hud-tools` (replaces `pulse-harness-legend`), `pulse-hud-activity` (replaces `pulse-foot`).

New `t()` keys, in both `sv.json` and `en.json`:

| Key | en | sv |
|---|---|---|
| `pulse.tools` | Tools | Verktyg |
| `pulse.kindShort.read` | R | L |
| `pulse.kindShort.write` | W | S |
| `pulse.kindShort.delete` | D | T |

Reused: `pulse.window`, `pulse.kind.*`, `pulse.harnessLegend`, `pulse.unknownHarness`. No new token, no new dependency (NFR3).
