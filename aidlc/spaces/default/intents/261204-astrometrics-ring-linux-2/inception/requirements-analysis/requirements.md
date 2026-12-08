# Requirements Analysis — Astrometrics ring silent on Linux, missing lightning and agents

## Intent Analysis

The Astrometrics ring (Pulse view) stopped showing agent file activity after v0.4.0 on Linux, and lightning bolts plus agent designations no longer appear on either Linux or macOS. The user wants an EPIC-00 story documenting the regression and a code fix that restores file marks, lightning bolts, and agent words in the ring on both platforms.

## Functional Requirements

**FR1** — The Pulse file watcher reports project file changes made outside an agent turn, on every supported platform (Linux packaged build, macOS, dev mode), so the Astrometrics ring shows file marks for changes that happen while no agent is actively working.

**FR2** — On Linux, the Pulse file watcher uses polling (`usePolling: true`) when watching project files, because `fs.watch` (inotify) there is not recursive and has a per-user watch limit, causing missed file events.

**FR3** — Lightning bolts (US-0422) are drawn in the Astrometrics ring for file touches in the last minute whenever recent touches exist, on both Linux and macOS.

**FR4** — Agent words appear in the centre cloud of the Astrometrics ring for agents with recent touches, on both Linux and macOS.

**FR5** — File changes from an external editor or terminal outside the app's own agent tabs are credited to the project's Pulse store and shown in Astrometrics.

## Non-Functional Requirements

**NFR1** — The fix must not regress existing Pulse behaviour on macOS (FSEvents-based watching remains the default there).

**NFR2** — Polling interval on Linux is bounded (1 second) so CPU impact stays low.

**NFR3** — All user-facing text continues to go through `t()` with ICU placeholders; no new untranslated strings.

## Constraints

- Linux packaged `.deb` build uses chokidar v4's `fs.watch` (inotify) by default, which is non-recursive and subject to a per-user watch limit.
- macOS uses FSEvents via chokidar and is not affected by the polling change.
- The file watcher only starts when `setActive` passes a root; it previously passed `null` when all agents were idle, stopping observation between agent turns.

## Assumptions

- The user's Linux machine runs a packaged `.deb` build of v0.4.0 (Q2 answer).
- File changes come both through the app's own agent tabs and through external editors/terminals outside the app (Q1 answer).
- Lightning bolts and agent words previously appeared in v0.3.x and stopped after v0.4.0 (Q3 answer).

## Out of Scope

- Changing the LCARS visual design of the Astrometrics ring itself.
- Adding new view types or navigation entries.
- Changing the release or CI pipeline.

## Open Questions

None.
