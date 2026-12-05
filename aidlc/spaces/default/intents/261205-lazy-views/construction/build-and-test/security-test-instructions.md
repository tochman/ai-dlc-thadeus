# Security Test Instructions: US-0082

- No new input, IPC channel, dependency or secret. Views load from the app bundle by dynamic `import()` only.
- CI gitleaks scan on the pull request covers secrets as usual.
