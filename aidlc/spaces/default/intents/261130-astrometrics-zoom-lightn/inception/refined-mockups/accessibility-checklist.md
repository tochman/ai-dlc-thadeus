# Accessibility checklist (WCAG 2.1 AA)

## Sources
- `interaction-spec.md`, `design-system-mapping.md`

- [ ] Zoom pills are real `button`s, reachable by Tab, with translated `aria-label`s. When a pill cannot act, it is `disabled`.
- [ ] Zoom level announced through `aria-live="polite"` on the readout.
- [ ] Keyboard `+`, `-`, `0` work when the canvas has focus. The canvas keeps its `tabIndex` and its focus ring.
- [ ] Read, write and delete differ by dash pattern as well as colour (1.4.1 Use of colour).
- [ ] Flash rate: at most 8 per second across the ring and at most 2 per second per file, so no area flashes more than 3 times per second (2.3.1 Three flashes). Flash alpha is capped so text stays readable.
- [ ] Labels and the callout stay the same size on screen at every zoom level (1.4.4 is still met: the app zoom scales them).
- [ ] `prefers-reduced-motion` / `data-motion` other than `full`: no bead, no flashes, still frame (2.3.3).
- [ ] The screen-reader tooltip (`pulse-tooltip`) keeps its text at every zoom level and tilt.
- [ ] No emojis in the ring, its tooltips or its labels.
