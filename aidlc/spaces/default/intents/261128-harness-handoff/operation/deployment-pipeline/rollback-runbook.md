# Release Rollback Runbook — US-0807

## Trigger

Use this runbook if a published desktop release is broken, its updater/package smoke test fails, or a material defect makes the release unsafe to offer. The project uses fix-forward recovery: do not delete the tag or rewrite release history.

## Steps

1. Identify the affected release tag and confirm the failure from the published assets or installed app.
2. Mark the GitHub Release as a prerelease so the updater stops offering it:

   ```sh
   gh release edit vX.Y.Z --prerelease
   ```

3. Verify the release is marked prerelease and is no longer offered by the updater.
4. Record the defect as an EPIC-00 fix story in `docs/features/epic-00-fixes.md`; implement and verify the fix through its own workflow and pull request.
5. Ship the correction as the next patch version. Run the standard release pull-request, packaging, manual DMG, tag, and post-publish smoke gates.
6. Keep the broken tag and prerelease release for traceability. Do not delete the tag.

## Recovery checks

- Confirm the updater no longer offers the affected release.
- Confirm the next patch is published with DMG, DEB, and matching checksums.
- Confirm a previously installed app offers the corrected patch and About shows its version.

## Ownership and limits

The release maintainer performs the release edit and coordinates the fix-forward pull request. This is a desktop distribution rollback: there is no server traffic to shift and no database rollback. If GitHub Release editing fails, stop tagging further releases and restore the release's prerelease status through the repository's authorized GitHub release controls before resuming.
