# Releasing

`master` holds the current major and `2.x` the previous one. Both are release branches, every publish comes from one of them. While `master` is a release candidate line (its root `package.json` version is `X.Y.Z-rc.N`), its releases go to the `rc` dist-tag and `2.x` keeps `latest`. Once `X.Y.Z` is released, `master` publishes to `latest` and `2.x` to `v2`.

All publishing goes through `publish-to-npm.yaml`, which always runs on `master` (the npm environment and trusted publishing are tied to it) and takes the tag, branch or commit to publish. It tests the commit with that line's own test workflow, picks the dist-tag from the version, tags the release and, for the line on `latest`, publishes the Python package as well.

**Model updates** are proposed to both lines every month by `model-updater.yml`. Merging a model update PR publishes it: a patch release on a stable line, the next release candidate on a release candidate line.

**Release candidates** are cut by hand, the version is the next `rc.N` that is not on npm yet. Like in crawlee and apify-sdk-js, they only get a git tag, the version bump is not committed.

```bash
gh workflow run publish-to-npm.yaml --ref master -f ref=master -f rc=true
```

**Stable releases** (including the first `X.0.0`) are made by creating a GitHub release on the right branch, tagged with the new version (e.g. `v3.0.0` on `master`, `v2.1.95` on `2.x`). The publish commits the version bump back to the branch.

**Maintenance fixes** for v2 are merged into `2.x` and released the same way. Fixes that apply to both lines need a PR to each branch.
