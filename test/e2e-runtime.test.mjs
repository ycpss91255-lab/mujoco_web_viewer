import assert from 'node:assert/strict';
import test from 'node:test';
import { startRuntime } from './e2e/runtime.mjs';

test('owns a known container before starting it and removes it after a failed launch', async () => {
  const calls = [];
  const docker = async args => {
    calls.push(args);
    if (args[0] === 'create') return { stdout: 'owned-container-id\n' };
    if (args[0] === 'start') throw new Error('start failed');
  };
  await assert.rejects(startRuntime('test-image', 'unique-viewer', {}, docker), /start failed/);
  assert.equal(calls[0][0], 'create');
  assert.ok(calls[0].includes('unique-viewer'));
  assert.ok(calls[0].includes('owner=mujoco_web_viewer'));
  assert.deepEqual(calls.slice(1), [['start', 'owned-container-id'], ['rm', '--force', 'owned-container-id']]);
});

test('removes exactly the started runtime when the test completes', async () => {
  const calls = [];
  const docker = async args => {
    calls.push(args);
    return { stdout: args[0] === 'create' ? 'owned-container-id\n' : '' };
  };
  const runtime = await startRuntime('test-image', 'unique-viewer', { VIEWER_E2E_OWNER: 'test-owner' }, docker);
  const label = calls[0].indexOf('--label');
  assert.ok(label > 0);
  assert.equal(calls[0][label + 1], 'owner=test-owner');
  await runtime.close();
  assert.deepEqual(calls.slice(1), [['start', 'owned-container-id'], ['logs', 'owned-container-id'], ['rm', '--force', 'owned-container-id']]);
});
