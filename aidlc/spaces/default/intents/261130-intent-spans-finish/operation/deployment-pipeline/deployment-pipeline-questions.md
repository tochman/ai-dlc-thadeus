# Deployment Pipeline Questions: US-0309

No questions for the person. Every answer is already affirmed in `team.md` → Deployment:

- Strategy: desktop release by tag; no blue/green or canary.
- Promotion gates: story PR `verify` → release PR builds → hand check → tag.
- Production approval: the person tags the release.
- Rollback: fix forward, release marked as prerelease.
- Feature flags: none needed.
