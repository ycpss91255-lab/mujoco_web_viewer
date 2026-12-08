import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';

test('rollup requires success from all verification jobs', () => {
  const run = (...results) => spawnSync('bash', ['script/ci/rollup.sh', ...results], { encoding: 'utf8' }).status;
  const all = Array(5).fill('success');
  assert.equal(run(...all), 0);
  assert.equal(run(...all.slice(1)), 1);
  for (const status of ['skipped', 'failure', 'cancelled']) {
    for (let i = 0; i < all.length; i++) {
      const results = [...all];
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
  assert.deepEqual(jobs['ci-rollup'].needs, ['commit-attribution', 'call-docker-build', 'chromium-e2e', 'runtime-boot', 'verify-tag-on-main']);
  assert.ok(jobs['ci-rollup'].steps.some(step => step.run?.includes('script/ci/rollup.sh')));
  assert.doesNotMatch(source, /demo-video|DEMO_VIDEO_TOKEN|post_demo\.sh|record_demo\.sh/);
  assert.deepEqual(jobs['call-release'].needs, ['ci-rollup']);
  assert.deepEqual(jobs['publish-image'].needs, [
    'ci-rollup', 'call-release', 'runtime-boot', 'verify-tag-on-main',
  ]);
  assert.ok(jobs['verify-tag-on-main'].steps.some(step => step.run?.includes('verify_release.sh')));
  assert.ok(jobs['runtime-boot'].steps.some(step => step.run?.includes('runtime_boot_smoke.sh')));
  assert.match(jobs['publish-image'].if, /needs.call-release.result == 'success'/);
  assert.match(jobs['publish-image'].if, /github.event_name == 'workflow_dispatch'/);
  assert.match(jobs['call-release'].if, /github.event_name == 'push'/);
});

test('main CI checks tracked files for local identifiers before rollup', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  const attribution = jobs['commit-attribution'];
  const checkout = attribution.steps.findIndex(step => step.uses?.startsWith('actions/checkout@'));
  const check = attribution.steps.findIndex(step => step.run === 'python3 script/ci/check_local_identifiers.py');
  assert.ok(checkout >= 0 && check > checkout);
  assert.equal(attribution.if, undefined);
  assert.equal(attribution.steps[check].if, undefined);
  assert.ok(jobs['ci-rollup'].needs.includes('commit-attribution'));
});

test('Chromium uses the supported Ubuntu image for the pinned Playwright version', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  assert.equal(jobs['chromium-e2e']['runs-on'], 'ubuntu-24.04');
  assert.ok(jobs['chromium-e2e'].steps.some(step => step.run?.includes('script/ci/real-stream-container.sh')));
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

test('build worker requires the browser and example stages', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  assert.deepEqual(jobs['call-docker-build'].with.extra_stages?.split(','), ['e2e-test', 'example', 'example-test']);
  assert.match(readFileSync('Dockerfile', 'utf8'), /FROM runtime AS e2e-test/);
});

test('real-picture verification runs the pinned simulator on every CI ref', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  const e2e = jobs['chromium-e2e'];
  assert.equal(e2e.if, undefined);
  const simulator = e2e.steps.find(step => step.with?.repository === 'ycpss91255-lab/mujoco');
  assert.equal(simulator.with.ref, '065da2adb3115e13b5d34b58a278fd5aefe1219e');
  assert.ok(e2e.steps.some(step => /docker build .*--target stream .* simulator/.test(step.run)));
  assert.ok(e2e.steps.some(step => step.run?.includes('real-stream-container.sh mujoco-stream:viewer-ci')));
});

test('runtime deployment is required on native AMD64 and ARM64 runners', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  const runtime = jobs['runtime-boot'];
  assert.deepEqual(runtime.strategy?.matrix.runner, ['ubuntu-24.04', 'ubuntu-24.04-arm']);
  assert.equal(runtime['runs-on'], '${{ matrix.runner }}');
  assert.ok(jobs['ci-rollup'].needs.includes('runtime-boot'));
});

test('recording refuses to use the fake stream or skip the pause', t => {
  const work = mkdtempSync('/tmp/mj-record-test-');
  t.after(() => rmSync(work, { recursive: true, force: true }));
  writeFileSync(work + '/docker', '#!/bin/sh\necho unexpected-docker >&2\nexit 2\n', { mode: 0o755 });
  const recording = spawnSync('bash', ['script/ci/record_demo.sh'], {
    encoding: 'utf8', env: { ...process.env, MJ_REAL_ORIGIN: '', MJ_DEMO_PID: '', PATH: work + ':' + process.env.PATH, VIEWER_IMAGE: '' },
  });
  assert.notEqual(recording.status, 0);
  assert.match(recording.stderr, /MJ_REAL_ORIGIN/);
});

test('v0.1.0 resolves to its commit on main and manual publishing requires a Release', t => {
  const root = mkdtempSync('/tmp/mj-release-test-');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => {
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', env: { ...process.env,
      GIT_AUTHOR_NAME: 'Fixture', GIT_COMMITTER_NAME: 'Fixture',
      GIT_AUTHOR_EMAIL: 'fixture@example.com', GIT_COMMITTER_EMAIL: 'fixture@example.com',
    } });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  git('init', '-q');
  git('commit', '--allow-empty', '-m', 'main');
  const main = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', main);
  git('tag', '-a', 'v0.1.0', '-m', 'release fixture');
  git('commit', '--allow-empty', '-m', 'unmerged');
  const unmerged = git('rev-parse', 'HEAD');
  git('tag', 'v0.2.0');
  writeFileSync(root + '/gh', '#!/bin/sh\n[ "$*" = "release view v0.1.0" ] && [ "$HAS_RELEASE" = 1 ]\n', { mode: 0o755 });
  const script = process.cwd() + '/script/ci/verify_release.sh';
  const verify = (sha, tag, event, release = '') => spawnSync('bash', [script], {
    cwd: root, encoding: 'utf8', env: { ...process.env, PATH: root + ':' + process.env.PATH,
      GITHUB_SHA: sha, GITHUB_REF_NAME: tag, GITHUB_EVENT_NAME: event, HAS_RELEASE: release },
  });
  const push = verify(main, 'v0.1.0', 'push');
  assert.equal(push.status, 0, push.stderr);
  assert.equal(push.stdout.trim(), '0.1.0');
  assert.match(verify(unmerged, 'v0.1.0', 'workflow_dispatch').stderr, /does not match/);
  assert.match(verify(unmerged, 'v0.2.0', 'push').stderr, /not reachable/);
  assert.match(verify(main, 'v0.1.0', 'workflow_dispatch').stderr, /Release.*required/);
  assert.equal(verify(main, 'v0.1.0', 'workflow_dispatch', '1').status, 0);
});

test('local real-stream recording uses the simulator launcher with native GL disabled', t => {
  const root = mkdtempSync('/tmp/mj-launcher-test-');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(root + '/script');
  writeFileSync(root + '/script/mj-up', '#!/bin/sh\nprintf "Launcher: %s %s\\n" "$*" "$MUJOCO_GL"\nexit 1\n',
    { mode: 0o755 });
  const result = spawnSync('bash', ['script/ci/real-stream.sh', root], {
    encoding: 'utf8', env: { ...process.env, MUJOCO_GL: 'egl' },
  });
  assert.match(result.stdout, /Launcher: stream disable/);
});

test('release verification requires an uploaded picture from the real stream', () => {
  const { jobs } = parse(readFileSync('.github/workflows/main.yaml', 'utf8'));
  const steps = jobs['chromium-e2e'].steps;
  const run = steps.findIndex(step => step.run?.includes('real-stream-container.sh'));
  assert.ok(steps[run].env?.MJ_REAL_PICTURE?.endsWith('/mujoco-scene.png'));
  const upload = steps.findIndex(step => step.with?.name === 'mujoco-real-picture');
  assert.ok(upload > run);
  assert.ok(steps[upload].uses.startsWith('actions/upload-artifact@'));
  assert.equal(steps[upload].with.path, steps[run].env.MJ_REAL_PICTURE);
  assert.equal(steps[upload].with['if-no-files-found'], 'error');
  assert.ok(jobs['ci-rollup'].needs.includes('chromium-e2e'));
  assert.match(jobs['publish-image'].if, /needs.ci-rollup.result == 'success'/);
});
