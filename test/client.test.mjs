import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { connect } from '../packages/mj-core/index.mjs';
import { startFake } from './fake-server.mjs';

function captureLogs(t) {
  const logs = [];
  for (const level of ['info', 'warn', 'error']) {
    t.mock.method(console, level, (...args) => logs.push([level, ...args]));
  }
  return logs;
}

async function until(predicate) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await delay(20);
  }
  assert.fail('Timed out waiting for client state');
}

test('authenticates, animates WASM geoms, replaces models and reconnects', { timeout: 14000 }, async t => {
  const logs = captureLogs(t);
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
  const target = fake.origin.replace('http:', 'ws:') + '/ws';
  assert.deepEqual(logs.map(([, message]) => message), [
    `[mjviz] dialing ${target}`, '[mjviz] hello', '[mjviz] model loaded',
    '[mjviz] model loaded', '[mjviz] disconnected', `[mjviz] reconnecting to ${target}`,
    '[mjviz] hello', '[mjviz] model loaded',
  ]);
  assert.doesNotMatch(JSON.stringify(logs), /fixture-key/);
});

test('reports rejected credentials', { timeout: 6000 }, async t => {
  const logs = captureLogs(t);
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
  assert.deepEqual(logs.at(-1), ['error', '[mjviz] Authentication rejected']);
  assert.doesNotMatch(JSON.stringify(logs), /wrong|fixture-key/);
});

test('times out when an open socket never sends mjviz hello', { timeout: 12000 }, async t => {
  const logs = captureLogs(t);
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
  assert.deepEqual(logs.at(-1), ['error', '[mjviz] Timed out waiting for mjviz hello']);
});

test('stalled state recovers on valid frames and reconnects after a prolonged pause', { timeout: 30000 }, async t => {
  const logs = captureLogs(t);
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
  assert.equal(logs.filter(([, text]) => text === '[mjviz] stalled').length, 2);
  assert.ok(logs.some(([, text]) => text === '[mjviz] ended'));
});

test('normalises thrown values for the overlay and console without disclosing secrets', async t => {
  const logs = captureLogs(t);
  const fake = await startFake({ key: 'fixture-key' });
  t.after(() => fake.close());
  let failure;
  t.mock.method(globalThis, 'fetch', async () => { throw failure; });
  for (const [value, expected] of [
    ['network down', 'network down'],
    [new Error('offline'), 'offline'],
    ['failed https://127.0.0.1/private?token=private', 'failed [redacted]'],
    ['Authorization: Bearer private', 'Unknown connection error'],
    [{ message: 'bad model', token: 'private' }, 'bad model'],
    [{ info: 'unavailable' }, 'unavailable'],
    [{ secret: 'private' }, 'Unknown connection error'],
    [undefined, 'Unknown connection error'],
    [{ get message() { throw 1; } }, 'Unknown connection error'],
    [new SyntaxError('Unexpected token in private'), 'Invalid JSON'],
    [{ code: 503 }, 'Connection error (503)'],
    [new DOMException('blocked', 'SecurityError'), 'blocked'],
    ['fixture-key rejected fixture-key', '[redacted] rejected [redacted]'],
  ]) {
    failure = value;
    const errors = [];
    const stop = connect({
      origin: fake.origin, key: 'fixture-key',
      onStatus(status, detail) {
        if (status === 'error') errors.push(detail);
      },
    });
    try {
      await until(() => errors.length);
      assert.equal(errors[0], expected);
      assert.deepEqual(logs.at(-1), ['error', `[mjviz] ${expected}`]);
    } finally {
      stop();
    }
  }
  assert.doesNotMatch(JSON.stringify(logs), /fixture-key|private/);
});

test('silence after hello stalls and reconnects even with a cached model', async t => {
  const fake = await startFake({ key: 'fixture-key' });
  fake.pause(true);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const statuses = [];
  let loaded = false;
  const stop = connect({
    origin: fake.origin, key: 'fixture-key',
    onModel: () => { loaded = true; },
    onStatus: status => statuses.push(status),
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => loaded);
  t.mock.timers.tick(4999);
  assert.equal(statuses.at(-1), 'connected');
  t.mock.timers.tick(1);
  assert.equal(statuses.at(-1), 'stalled');
  t.mock.timers.tick(10000);
  assert.equal(statuses.at(-1), 'ended');
  await until(() => {
    t.mock.timers.tick(500);
    return fake.authCount === 2 && statuses.at(-1) === 'connected';
  });
  assert.equal(fake.manifestRequests, 1);
  t.mock.timers.tick(5000);
  assert.equal(statuses.at(-1), 'stalled');
});

test('a hung manifest times out, aborts and reconnects', async t => {
  const fake = await startFake({ key: 'fixture-key' });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let pending;
  t.mock.method(globalThis, 'fetch', (url, { signal }) => {
    assert.equal(url, fake.origin + '/model/manifest.json');
    pending = signal;
    return new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason));
    });
  }, { times: 1 });
  const statuses = [];
  const stop = connect({
    origin: fake.origin, key: 'fixture-key',
    onStatus: (status, detail) => statuses.push({ status, detail }),
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => pending);
  t.mock.timers.tick(59999);
  assert.equal(statuses.at(-1).status, 'connected');
  t.mock.timers.tick(1);
  assert.equal(statuses.at(-1).status, 'error');
  assert.match(statuses.at(-1).detail, /timed out.*model/i);
  assert.ok(pending.aborted);
  await until(() => {
    t.mock.timers.tick(500);
    return fake.authCount === 2;
  });
  await until(() => statuses.at(-1).status === 'scene-ready');
});
