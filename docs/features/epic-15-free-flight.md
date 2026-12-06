

**US-1509: A deep overhaul of the Free flight view, in line with the app's design** 📋 Planned, for v0.4.4
- As a **developer using Free flight**, in order to **trust and use it like every other part of THADEUS**, I would like **the Free flight list and detail rebuilt from the ground up in the app's LCARS design, so they look and work like the intents list and the other views**.
- **Epic:** EPIC-15
- **Priority:** Highest
- **Complexity:** Large
- **Background:** Said by the person on 2026-12-06: "the free flight UI is a damn joke. we need to do a really deep overhaul and get this part of the app in line with the design … this is important and it must come across." US-1503 built the view and US-1507 patched the list, but Free flight still does not look or behave like the rest of the app. Patching rows, as US-0088 planned, is not enough: this is a deep overhaul of the whole view, not a fix. It replaces US-0088, which moved here.
- **Acceptance Criteria:**
  - [ ] **Given** the Free flight view next to the intents list, **then** a person cannot tell them apart in design: the same LCARS elbow framing, arm and sub-block navigation, row shape, colours, type, spacing and states (hover, selected, empty, loading).
  - [ ] **Given** a design pass before any code, **then** the new list and detail are shown to the person as rendered pictures of the real app, at full size and retina sharpness, and approved before they are built.
  - [ ] **Given** many sessions, **when** the view is open, **then** the list scrolls inside the view, never draws over the terminal or the Quick commands bar, and every row uses its full width.
  - [ ] **Given** two sessions that start in the same minute on the same branch, **then** each row tells them apart (its saved title, or its first changed file and its turn count), sorted newest first.
  - [ ] **Given** a free session that edited files and made commits, **then** its detail shows what it did: the files (opening in the editor), the commits (linked to their pull request when there is one), its turns and its cost.
  - [ ] **Given** recorded token readings, **then** a session's cost counts only its free turns, and all free sessions add up to the project total.
  - [ ] Every text goes through `t()` in Swedish and English; no emojis or raw markdown in labels.
  - [ ] Tests are written first for each behaviour; the existing suite stays green; the app is never opened visibly on the person's screen by tests or perf runs.
- **Notes:** Runs on the AI-DLC `express` plan (the person's choice), not quick-fix. Reference designs: the intents list and the other LCARS views (rule: ALWAYS follow the LCARS interface). Ask for a reference picture as soon as a design question is unclear, and build visual changes behind a switch until the rendered pictures are approved. Takes over the acceptance criteria of US-0088.
- **Dependencies:** US-1503, US-1507
