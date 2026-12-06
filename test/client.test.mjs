import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { connect } from '../packages/mj-core/index.mjs';
import { startFake } from './fake-server.mjs';

async function until(predicate) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await delay(20);
  }
  assert.fail('Timed out waiting for client state');
}

test('authenticates, animates WASM geoms, replaces models and reconnects', { timeout: 14000 }, async t => {
  const fake = await startFake({ key: 'fixture-key' });
  const statuses = [];
  const poses = [];
  let models = 0;
  let malformed = 0;
  const stop = connect({
    origin: fake.origin, key: 'fixture-key',
    onStatus: status => statuses.push(status),
    onModel: geoms => { assert.equal(geoms.length, 6); models++; },
    onPose: ({ positions }) => poses.push(positions[4 * 3]),
    onMalformed: count => { malformed = count; },
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => poses.length >= 3);
  assert.notEqual(poses[0], poses.at(-1));
  assert.equal(fake.authCount, 1);
  fake.malformed();
  await until(() => malformed === 1);
  fake.reload();
  await until(() => models === 2);
  fake.reload(false);
  fake.disconnect();
  await until(() => fake.authCount === 2 && models === 3);
  assert.ok(statuses.includes('disconnected'));
  assert.ok(statuses.includes('scene-ready'));
  assert.ok(fake.manifestRequests >= 3);
});

test('reports rejected credentials', { timeout: 6000 }, async t => {
  const fake = await startFake({ key: 'fixture-key' });
  const errors = [];
  const stop = connect({
    origin: fake.origin, key: 'wrong', onStatus: (status, detail) => {
      if (status === 'error') errors.push(detail);
    },
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => errors.length > 0);
  assert.match(errors[0], /auth/i);
  assert.equal(fake.authCount, 0);
});
