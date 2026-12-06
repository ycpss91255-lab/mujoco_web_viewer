import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';

test('rollup requires a video on pull requests and all other checks on every event', () => {
  const run = (event, results) => spawnSync('bash', ['script/ci/rollup.sh', event, ...results], { encoding: 'utf8' }).status;
  assert.equal(run('pull_request', ['success', 'success', 'success', 'success']), 0);
  assert.equal(run('pull_request', ['success', 'success', 'success', 'skipped']), 1);
  for (const event of ['merge_group', 'push', 'workflow_dispatch']) {
    assert.equal(run(event, ['success', 'success', 'success', 'skipped']), 0);
    assert.equal(run(event, ['success', 'skipped', 'success', 'skipped']), 1);
    assert.equal(run(event, ['success', 'success', 'success', 'failure']), 1);
  }
});

test('workflow wires merge queue and PR demo into the required check', () => {
  const workflow = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  assert.deepEqual(workflow.on.merge_group?.types, ['checks_requested']);
  assert.equal(workflow.jobs['call-docker-build'].with.merge_group_same_repo, 'true');
  const rollup = workflow.jobs['ci-rollup'];
  assert.deepEqual(rollup.needs, ['commit-attribution', 'call-docker-build', 'chromium-e2e', 'demo-video']);
  assert.match(rollup.steps[0].run, /script\/ci\/rollup\.sh/);
  assert.match(workflow.jobs['demo-video'].if, /pull_request/);
  assert.match(workflow.jobs['demo-video'].steps.at(-1).run, /post_demo\.sh/);
});

test('browser jobs use the supported Ubuntu image for the pinned Playwright version', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  for (const id of ['chromium-e2e', 'demo-video']) {
    assert.equal(jobs[id]['runs-on'], 'ubuntu-24.04', id);
  }
});
