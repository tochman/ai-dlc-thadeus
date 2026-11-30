# User Stories: US-0304 Intent spans

## US-0304: Intent spans: one shared reading of the audit log

**As a** developer of THADEUS,
**I want** one pure module that turns an intent's audit events into spans,
**so that** every time-based view builds on one agreed reading of the audit log.

### Acceptance Criteria

- **Given** the fixtures under `tests/fixtures/audit/spans/`, **when** `buildSpans` runs, **then** it returns exactly each fixture's expected spans.
- **Given** a stage span with a gate wait and a question wait, **when** `timeShare` runs, **then** parts add up to the span's length to the millisecond.
- **Given** `t` = the last event, **when** `stateAt` runs, **then** each stage's status equals its status in the parsed `aidlc-state.md`.
- **Given** the existing `workingAgents` tests, **when** rewritten on `buildSpans`, **then** they pass unchanged.
- **Given** the 23,647-line audit shard fixture, **when** `buildSpans` runs, **then** it completes in under 50 ms.
- **Given** unknown events or blocks without timestamps, **when** `buildSpans` runs, **then** it never throws.
- **Given** the module, **then** it has no `fs` or Electron imports and at least 90% line coverage.
- **Given** `loadIntentDetail`, **then** it adds `detail.spans`.

### Dependencies

US-0104, US-0507 (both released).
