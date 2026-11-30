**Collaborator:** aidlc-quality-agent

# Integration Test Instructions: US-0064

By hand, in the built app, on a project with old opencode sessions in its database:

1. Open the project's Agent progress. No idle "Main · opencode" rows from days ago are listed.
2. Run an opencode chat outside the app. Its main row shows while events arrive, and goes about 10 minutes after the last one.
3. Open an agent tab and leave it idle for more than 10 minutes. Its main row stays until the tab is closed.
