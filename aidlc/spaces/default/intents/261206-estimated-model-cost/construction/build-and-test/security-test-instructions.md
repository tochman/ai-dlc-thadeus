# Security Test Instructions — US-0090

No new input boundary, secret or permission. Model names come from local session files the app already reads. They are only lowercased and matched by keyword, never run or written anywhere. The gitleaks scan in CI's `verify` job covers the pull request.
