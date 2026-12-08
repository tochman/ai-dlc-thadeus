# Accessibility checklist

## Sources
- `requirements.md` (NFR1, NFR4, FR7); `mockups.md`

- [ ] Tools panel is a `ul` with `aria-label={t('pulse.harnessLegend')}`; each tool an `li` (NFR1).
- [ ] Compact mode keeps each name in the `li`'s accessible text (visually hidden, not removed) and as `title` (FR7).
- [ ] Activity key stays `aria-hidden="true"`; the bars keep their current semantics (NFR1).
- [ ] No new focusable element; tab order unchanged (NFR1).
- [ ] Text contrast on `--bg`: `--amber`, `--steel-text`, `--slate-5` all above 4.5:1 at 11 px.
- [ ] No motion in the HUD; reduced motion changes nothing (NFR4).
