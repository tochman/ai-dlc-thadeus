# Security Test Instructions: US-0081

- **Paths:** journal file names still pass the existing key check (`KEY`, no `..`) before any read. The index path is built from a sha1 of the root, never from file content.
- **Index content:** the index holds only what the journal already holds, in summary form: no prompt text, tool input or agent message (US-1501). It lives in the app's user data folder, not the repository, so it is never committed.
- **Broken or tampered index:** it is ignored and rebuilt, and it never breaks the list. Covered by the Step 6 tests.
- **Secrets:** none added. The gitleaks scan runs in CI.
