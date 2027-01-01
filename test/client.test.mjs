import assert from 'node:assert/strict';
import test from 'node:test';
import { connect } from '../packages/mj-core/index.mjs';
import { startFake, until } from './fake-server.mjs';

function captureLogs(t) {
  const logs = [];
  for (const level of ['info', 'warn', 'error']) {
    t.mock.method(console, level, (...args) => logs.push([level, ...args]));
  }
  return logs;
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
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const events = [];
  const stop = connect({
    origin: fake.origin, key: 'wrong',
    onStatus: (status, detail) => events.push({ status, detail }),
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => events.length > 1);
  t.mock.timers.tick(240000);
  assert.deepEqual(events.slice(1), [{ status: 'auth-rejected', detail: 'Authentication rejected' }]);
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
    onStatus(status) {
      if (status === 'error' || status === 'disconnected') reportStatus(status);
    },
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => fake.authCount === 1);
  assert.equal(await reported, 'disconnected');
  assert.equal(fake.manifestRequests, 0);
  assert.deepEqual(logs.at(-1), ['error', '[mjviz] Timed out waiting for mjviz hello']);
});

test('normalises thrown values for the console during retries without disclosing secrets', async t => {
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
      onStatus(status) {
        if (status === 'error' || status === 'disconnected') errors.push(status);
      },
    });
    try {
      await until(() => errors.length);
      assert.equal(errors[0], 'disconnected');
      assert.deepEqual(logs.at(-1), ['error', `[mjviz] ${expected}`]);
    } finally {
      stop();
    }
  }
  assert.doesNotMatch(JSON.stringify(logs), /fixture-key|private/);
});

test('silence after model load stays connected until the original startup deadline', async t => {
  const fake = await startFake({ key: 'fixture-key' });
  fake.pause(true);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const logs = captureLogs(t);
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
  assert.equal(statuses.at(-1), 'connected');
  t.mock.timers.tick(114999);
  assert.equal(statuses.at(-1), 'connected');
  assert.equal(fake.authCount, 1);
  t.mock.timers.tick(1);
  assert.equal(statuses.at(-1), 'never-started');
  assert.deepEqual(logs.filter(([level]) => level === 'warn'), [
    ['warn', '[mjviz] never-started'],
  ]);
});

test('a silent reload preserves the stall and terminal deadlines from the last pose', async t => {
  const fake = await startFake({ key: 'fixture-key' });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let models = 0;
  let status;
  const stop = connect({
    origin: fake.origin, key: 'fixture-key',
    onModel: () => { models++; },
    onStatus: value => { status = value; },
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => status === 'scene-ready');
  fake.pause(true);
  t.mock.timers.tick(2000);
  fake.reload();
  await until(() => models === 2);
  t.mock.timers.tick(2999);
  assert.equal(status, 'connected');
  t.mock.timers.tick(1);
  assert.equal(status, 'stalled');
  t.mock.timers.tick(119999);
  assert.equal(status, 'stalled');
  t.mock.timers.tick(1);
  assert.equal(status, 'source-gone');
  assert.equal(fake.authCount, 1);
});

test('a hung manifest times out, aborts and reconnects', async t => {
  const fake = await startFake({ key: 'fixture-key' });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const logs = captureLogs(t);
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
  assert.equal(statuses.at(-1).status, 'disconnected');
  assert.deepEqual(logs.at(-1), ['error', '[mjviz] Timed out loading MuJoCo model']);
  assert.ok(pending.aborted);
  await until(() => {
    t.mock.timers.tick(500);
    return fake.authCount === 2;
  });
  await until(() => statuses.at(-1).status === 'scene-ready');
});
