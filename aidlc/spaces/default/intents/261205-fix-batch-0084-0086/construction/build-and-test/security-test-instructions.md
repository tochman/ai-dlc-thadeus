# Security Test Instructions: US-0084, US-0085, US-0086

- **US-0084:** `updater.test.js` checks that the password appears in no log, no error message, no argv and no returned object, and that it is masked if a command echoes it. The password stays in React state only and goes to sudo's stdin only.
- **US-0084:** the app never runs anything as root without the system's own authentication, and it never stores credentials.
- **US-0085:** the `handoff-new` marker is a local file in the app's own channel folder. It holds no secrets and is removed after one use.
- The gitleaks scan runs on each pull request.
