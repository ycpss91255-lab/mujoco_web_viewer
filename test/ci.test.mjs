import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';

test('rollup requires success from exactly the three CI checks', () => {
  const run = (...results) => spawnSync('bash', ['script/ci/rollup.sh', ...results], { encoding: 'utf8' }).status;
  assert.equal(run('success', 'success', 'success'), 0);
  for (const status of ['skipped', 'failure', 'cancelled']) {
    for (let i = 0; i < 3; i++) {
      const results = ['success', 'success', 'success'];
      results[i] = status;
      assert.equal(run(...results), 1);
    }
  }
});

test('workflow gates merge queue and releases on verification independently of PR videos', () => {
  const source = readFileSync('.github/workflows/main.yaml', 'utf8');
  const { on, jobs } = parse(source);
  assert.deepEqual(on.merge_group?.types, ['checks_requested']);
  assert.equal(jobs['call-docker-build'].with.merge_group_same_repo, 'true');
  assert.deepEqual(jobs['ci-rollup'].needs, ['commit-attribution', 'call-docker-build', 'chromium-e2e']);
  assert.ok(jobs['ci-rollup'].steps.some(step => step.run?.includes('script/ci/rollup.sh')));
  assert.doesNotMatch(source, /demo-video|DEMO_VIDEO_TOKEN|post_demo\.sh|record_demo\.sh/);
  assert.deepEqual(jobs['call-release'].needs, ['ci-rollup']);
  assert.deepEqual(jobs['publish-image'].needs, ['ci-rollup', 'call-release']);
  assert.equal(jobs['call-release'].if, "startsWith(github.ref, 'refs/tags/')");
  assert.equal(jobs['publish-image'].if, "startsWith(github.ref, 'refs/tags/')");
});

test('Chromium uses the supported Ubuntu image for the pinned Playwright version', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  assert.equal(jobs['chromium-e2e']['runs-on'], 'ubuntu-24.04');
  assert.ok(jobs['chromium-e2e'].steps.some(step => step.run?.includes('script/ci/e2e.sh')));
});

test('rollup checks out the script before running it on a hosted runner', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  const rollup = jobs['ci-rollup'];
  const checkout = rollup.steps.findIndex(step => step.uses?.startsWith('actions/checkout@'));
  const script = rollup.steps.findIndex(step => step.run?.includes('script/ci/rollup.sh'));
  assert.ok(checkout >= 0 && checkout < script, 'checkout must precede the rollup script');
  assert.equal(rollup.permissions.contents, 'read');
  assert.equal(rollup.steps[checkout].with['persist-credentials'], false);
});
