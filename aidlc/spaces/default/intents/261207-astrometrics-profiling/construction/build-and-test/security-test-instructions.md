# Security test instructions (US-0428)

- The trace switch is dev-only and off by default. Traces go to the git-ignored `.traces/` folder, never into a commit (`.gitignore`).
- The long-running `git check-ignore` process gets paths on stdin, with no shell, and is restarted at most every 10 s (`createIgnoreChecker`, `tests/main/ignoreChecker.test.js`).
- The gitleaks scan runs on the pull request in CI, as usual.
