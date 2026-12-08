# Integration Test Instructions: US-1507

- **Full suite:** `npx vitest run tests/ --coverage`, on the branch with `main` merged in.
- **By hand:** open Free flight in a project with many sessions. Check that:
  - the list scrolls inside its drawer and never covers the terminal or the Quick commands bar;
  - no session that used `/aidlc` or Spec Kit is listed;
  - choosing a row shows its details.
