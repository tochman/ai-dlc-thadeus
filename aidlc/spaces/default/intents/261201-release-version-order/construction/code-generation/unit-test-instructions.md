# Unit test instructions (US-0062)

## Setup
vitest 5.1.0, `main` project (node). No new setup.

## Run this unit's tests
- `npx vitest run --project main tests/main/releases.test.js`

## Tests
- Replaced: the US-0419 text-order test becomes "lists versions by number, newest first (US-0062)": [v0.3.3, v0.3.4, v0.3.32, v0.3.33, v0.4.0, v1.0.0] come back as v1.0.0, v0.4.0, v0.3.33, v0.3.32, v0.3.4, v0.3.3.
- Unchanged: "lists each release ... newest first (FR3.2)" stays green.

## Coverage
One sort comparator changes; the removed comparator lowers no coverage. The 80% floor is checked in CI.

## Mocks and data
None. Plans and tags are built inline with the file's `PLAN` helper.
