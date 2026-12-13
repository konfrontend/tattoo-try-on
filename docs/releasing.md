# Releasing

Versions follow [Semantic Versioning](https://semver.org). Until `1.0.0`, releases are `1.0.0-beta.N`, then optionally `1.0.0-rc.N`.

Changes a user can notice go under `## Unreleased` in `CHANGELOG.md`, in the same branch as the change.

## Steps

1. Rename `## Unreleased` to the new version and set it in `package.json`.
2. `pnpm typecheck && pnpm lint && pnpm test && pnpm build`
3. Merge into `master`.
4. Tag the merge commit `v<version>` and push the tag.
5. Publish the GitHub Release with the changelog section as notes. Add `--prerelease` for a beta or release candidate:

   ```bash
   gh release create v<version> --verify-tag --prerelease --notes-file <notes file>
   ```

Publishing the Release is the only thing that deploys the live site: `.github/workflows/deploy.yml` builds the tag and sends it to Vercel. Pushes to any branch deploy nothing. The workflow reads the repository secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`.
