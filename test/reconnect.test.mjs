import assert from 'node:assert/strict';
import test from 'node:test';
import { connect } from '../packages/mj-core/index.mjs';
import { startFake, until } from './fake-server.mjs';

async function reconnectFixture(t, { silentHello = false, paused = false, rate = 60 } = {}) {
  const fake = await startFake({ key: 'fixture-key', silentHello, rate });
  fake.pause(paused);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tick = ms => t.mock.timers.tick(ms);
  const events = [];
  const last = () => events.at(-1).status;
  const stop = connect({
    origin: fake.origin, key: 'fixture-key',
    onStatus: (status, detail) => events.push({ status, detail }),
  });
  t.after(async () => { stop(); await fake.close(); });
  await until(() => silentHello ? fake.authCount === 1 : last() === (paused ? 'connected' : 'scene-ready'));

  async function lose() {
    fake.pause(true);
    fake.disconnect();
    await until(() => last() === 'disconnected');
  }

  async function retry() {
    const before = fake.authCount;
    tick(1999);
    assert.equal(last(), 'disconnected');
    tick(1);
    await until(() => fake.authCount === before + 1 && last() === 'connected');
  }

  async function exhaust() {
    const before = fake.authCount;
    await lose();
    for (let i = 0; i < 4; i++) {
      await retry();
      await lose();
    }
    await retry();
    fake.disconnect();
    await until(() => last() !== 'connected');
    assert.deepEqual(events.at(-1), paused ? {
      status: 'never-started',
      detail: 'no video from the source -- it never started. Check that it is running, then reload.',
    } : {
      status: 'source-gone', detail: 'stream ended -- the source is gone. Reload once it is back.',
    });
    const count = events.length;
    fake.pause(false);
    tick(240000);
    assert.equal(events.length, count);
    assert.equal(fake.authCount, before + 5);
  }

  return { fake, events, tick, last, lose, retry, exhaust };
}

test('fifth failed reconnect immediately latches source-gone', async t => {
  const client = await reconnectFixture(t);
  await client.exhaust();
});

test('socket errors retry without close and ignore late close events', t => {
  const sockets = [];
  class Socket extends EventTarget {
    constructor() {
      super();
      sockets.push(this);
    }
    close() {}
  }
  const original = globalThis.WebSocket;
  globalThis.WebSocket = Socket;
  t.after(() => { globalThis.WebSocket = original; });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const events = [];
  const stop = connect({ origin: 'http://localhost', onStatus: status => events.push(status) });
  t.after(stop);
  for (let i = 0; i < 6; i++) {
    assert.equal(sockets.length, i + 1);
    sockets[i].dispatchEvent(new Event('error'));
    if (i === 5) break;
    t.mock.timers.tick(2000);
    sockets[i].dispatchEvent(new Event('close'));
    assert.equal(events.at(-1), 'connecting');
  }
  assert.equal(events.at(-1), 'never-started');
  t.mock.timers.tick(120000);
  assert.equal(sockets.length, 6);
});

test('six silent dials exhaust the hello guards at 58 s', async t => {
  const { fake, tick, events, last } = await reconnectFixture(t, { silentHello: true });
  for (let dial = 1; dial <= 6; dial++) {
    await until(() => fake.authCount === dial);
    assert.equal(last(), 'connecting');
    tick(7999);
    assert.equal(last(), 'connecting');
    tick(1);
    if (dial === 6) break;
    tick(1999);
    assert.equal(last(), 'disconnected');
    tick(1);
  }
  assert.equal(fake.authCount, 6);
  assert.deepEqual(events.at(-1), {
    status: 'never-started',
    detail: 'no video from the source -- it never started. Check that it is running, then reload.',
  });
  const count = events.length;
  tick(240000);
  assert.equal(events.length, count);
});

test('recovery within budget resets both retries and the loss window', async t => {
  const { fake, tick, last, lose, retry, exhaust } = await reconnectFixture(t);
  await lose();
  await retry();
  fake.pause(false);
  await until(() => last() === 'scene-ready');
  tick(3000);
  await exhaust();
});

test('fifth failed reconnect immediately latches never-started before a pose', async t => {
  const client = await reconnectFixture(t, { paused: true });
  await client.exhaust();
});

test('failed dials preserve the original loss deadline', async t => {
  const { lose, retry, tick, last } = await reconnectFixture(t);
  await lose();
  await retry();
  await lose();
  await retry();
  tick(115999);
  assert.equal(last(), 'connected');
  tick(1);
  assert.equal(last(), 'source-gone');
});

test('five seconds of silence stalls even at 1 Hz and recovery cancels escalation', async t => {
  const { fake, tick, last } = await reconnectFixture(t, { rate: 1 });
  fake.pause(true);
  tick(4999);
  assert.equal(last(), 'scene-ready');
  tick(1);
  assert.equal(last(), 'stalled');
  tick(110000);
  assert.equal(last(), 'stalled');
  fake.pause(false);
  await until(() => last() === 'scene-ready');
  fake.pause(true);
  tick(5000);
  assert.equal(last(), 'stalled');
  tick(119999);
  assert.equal(last(), 'stalled');
  assert.equal(fake.authCount, 1);
  tick(1);
  assert.equal(last(), 'source-gone');
});
