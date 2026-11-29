# Requirements — US-0420: Project-level Astrometrics

## Intent Analysis

Give people running agents across multiple harnesses one project-wide Astrometrics view, so they can see activity across intents and free sessions and identify which harness performed each action.

## Functional Requirements

### Project-wide activity

- **FR1 — Project-level entry point:** Astrometrics is opened from the project's left arm. It is not nested inside an intent, and the intent view no longer offers it.
- **FR2 — Cross-project activity:** The view presents activity from every intent and free session in the project, grouped by its intent or free session. A selected intent can focus the view on that intent; free-session activity remains represented in the project-wide view.

### Harness attribution

- **FR3 — Attribute activity to its harness:** For each agent segment, the view shows the originating supported harness by name and LCARS colour tag. The hover callout and latest-actions readout also name that harness. When an intent changes harness, its segments retain the harness that produced each one.
- **FR4 — Harness legend and unknown activity:** The view includes a legend for the harnesses present in the displayed activity window. Activity with no known harness remains visible and is labelled “Unknown”.

## Non-Functional Requirements

- **NFR1 — Localization and interface consistency:** Every new user-facing string is provided through `t()` in Swedish and English. The view follows the existing LCARS interface and communicates harness identity with both a name and a colour tag.
- **NFR2 — Dependency constraint:** This change adds no runtime dependency.

## Constraints

- Implement this as **US-0420** in release plan **v0.3.32**; dependencies US-0419 and US-0058 are already delivered.
- Preserve the existing supported-harness activity data and the cross-harness intent behavior delivered by US-0807.

## Assumptions

- The existing Astrometrics activity window and its time-range behavior remain unchanged; this story changes project placement and harness attribution, not the time-window model.
- When no intent is selected, the view shows the project's activity; selecting an intent filters to its activity while keeping free sessions available in the project-wide view.

## Out of Scope

- Adding transcript backfill or other new activity sources.
- Adding a new harness or changing the existing activity-window controls.

## Open Questions

None.

## Sources

- Initial description: “US-0420: Astrometrics at project level, with the harness behind each action, as planned for release v0.3.32.”
- Workflow-selected scope: ultra-express.
- `docs/releases/0.3.32.md` — release plan and story order.
- `docs/features/epic-04-branding-and-desktop.md` — US-0420 intent, background, acceptance criteria, and dependencies.
- `aidlc/spaces/default/codekb/aidlc-dash/architecture.md` — existing Electron, activity, and view architecture.
- `aidlc/spaces/default/codekb/aidlc-dash/business-overview.md` — project-wide activity and LCARS conventions.
