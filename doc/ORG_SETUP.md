# Organization setup

These commands are for an organization maintainer after the repository and its default branch exist.

## Repository merge settings

```bash
repo=ycpss91255-lab/mujoco_web_viewer
gh api --method PATCH "repos/$repo" \
  -F allow_squash_merge=false \
  -F allow_rebase_merge=false \
  -F allow_merge_commit=true \
  -F allow_auto_merge=true \
  -F delete_branch_on_merge=true

gh api "repos/$repo" --jq '{allow_squash_merge, allow_rebase_merge, allow_merge_commit, allow_auto_merge, delete_branch_on_merge}'
```

## Default-branch merge queue

Add this entry under `repos:` in the organization's `.github/rulesets.yaml`. The shared template supplies the ruleset name `main merge queue`, the default-branch target, the Actions integration ID, and the queue timing.

```yaml
  mujoco_web_viewer:
    merge_method: MERGE
    required_checks: [ci-rollup]
    allowed_merge_methods: [merge]
    review_thread_resolution: true
```

Once CI has emitted `ci-rollup` and the configuration change has merged, run `bash script/sync-rulesets.sh --apply --repo mujoco_web_viewer` from the organization repository.

## Topics

Proposed entry under `repos:` in `.github/topics.yaml`, using the existing taxonomy.

```yaml
  mujoco_web_viewer:
    [application, docker, simulator, visualization]
```

After review and merge, run `bash script/sync-topics.sh --apply` in that repository.

## Release tag ruleset

Verify that `call-docker-build / docker-build` has reported on the release commit before creating its `v*` tag. For an existing ruleset with this name, use `PUT repos/$repo/rulesets/<id>` with the same payload.

```bash
gh api --method POST "repos/$repo/rulesets" --input - <<'JSON'
{
  "name": "Require CI for release tags",
  "target": "tag",
  "enforcement": "active",
  "bypass_actors": [],
  "conditions": {
    "ref_name": {
      "include": ["refs/tags/v*"],
      "exclude": []
    }
  },
  "rules": [
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": false,
        "do_not_enforce_on_create": false,
        "required_status_checks": [
          {
            "context": "call-docker-build / docker-build",
            "integration_id": 15368
          }
        ]
      }
    }
  ]
}
JSON
```

```bash
gh api "repos/$repo/rulesets" --jq '.[] | {id, name, target, enforcement}'
```

## PR video and image publishing

The `demo-video` job uses `gh pr comment --attach` to create or update the marked PR comment. GitHub CLI 2.99.0 or newer is required. The job first uses the workflow token unless a `DEMO_VIDEO_TOKEN` secret is configured. GitHub documents OAuth and classic personal access tokens for uploads. Workflow-token compatibility must be confirmed on GitHub. If the workflow token is rejected, supply a classic personal access token with write access to the repository as `DEMO_VIDEO_TOKEN`. The job fails if attachment fails.

For a release tag such as `v1.2.3`, a successful `ci-rollup` gates `call-release`, and `publish-image` publishes the linux/amd64 runtime to `ghcr.io/ycpss91255-lab/mujoco_web_viewer:1.2.3` after the release succeeds. The package must allow publishing from this repository's workflow.
