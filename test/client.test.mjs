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
  const fieldsOfView = [];
  let malformed = 0;
  const stop = connect({
    origin: fake.origin, key: 'fixture-key',
    onStatus: status => statuses.push(status),
    onModel(geoms, fovy) {
      fieldsOfView.push(fovy);
      assert.equal(geoms.length, 6);
      models++;
    },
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
  assert.deepEqual(fieldsOfView, [45, 45]);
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

test('times out when an open socket never sends mjviz hello', { timeout: 12000 }, async t => {
  const fake = await startFake({ key: 'fixture-key', silentHello: true });
  let reportStatus;
  const reported = new Promise(resolve => { reportStatus = resolve; });
  const stop = connect({
    origin: fake.origin, key: 'fixture-key',
    onStatus(status, detail) {
      if (status === 'error') reportStatus(detail);
    },
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => fake.authCount === 1);
  assert.equal(await reported, 'Timed out waiting for mjviz hello');
  assert.equal(fake.manifestRequests, 0);
});

test('stalled state recovers on valid frames and reconnects after a prolonged pause', { timeout: 30000 }, async t => {
  const fake = await startFake({ key: 'fixture-key' });
  const statuses = [];
  const stop = connect({
    origin: fake.origin, key: 'fixture-key',
    onStatus: (status, detail) => statuses.push({ status, detail }),
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => statuses.at(-1)?.status === 'scene-ready');
  fake.pause(true);
  await delay(5600);
  assert.equal(statuses.at(-1)?.status, 'stalled');
  fake.malformed();
  assert.match(statuses.at(-1).detail, /stopped sending updates/);
  fake.pause(false);
  await until(() => statuses.at(-1)?.status === 'scene-ready');
  fake.pause(true);
  await delay(15800);
  assert.ok(statuses.some(({ status, detail }) => status === 'ended' && /stream ended/.test(detail)));
  assert.equal(fake.authCount, 2);
  fake.pause(false);
  await until(() => statuses.at(-1)?.status === 'scene-ready');
});
