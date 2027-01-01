import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { captureDemo, prepareCanvasCapture } from './capture-demo.mjs';
import { startFake } from '../fake-server.mjs';
import { startRuntime } from './runtime.mjs';

const recording = process.env.RECORD_DEMO === '1';
const requireHardware = recording && Boolean(process.env.VIEWER_E2E_RENDER_DEVICE);
const external = process.env.MJ_REAL_ORIGIN;
const picture = process.env.MJ_REAL_PICTURE;
if (picture) assert.ok(external, 'Picture evidence requires a real MuJoCo stream');
if (recording) {
  assert.ok(external, 'Recording requires MJ_REAL_ORIGIN');
}
const key = external ? (process.env.MJ_WS_AUTH_KEY ?? '') : 'chromium-contract';
const fake = external ? null : await startFake({ key });
const source = new URL(external ?? fake.origin);
const portProbe = createServer();
await new Promise(resolve => portProbe.listen(0, '127.0.0.1', resolve));
const port = portProbe.address().port;
await new Promise(resolve => portProbe.close(resolve));
const viewer = 'http://127.0.0.1:' + port;
const target = await mkdtemp(join(tmpdir(), 'mj-viewer-e2e-'));
let closeServer;
let localServer;
let localServerError;
let browser;
let context;
try {
  const image = process.env.VIEWER_IMAGE;
  const env = { ...process.env, MJ_WS_HOST: source.hostname, MJ_WS_PORT: source.port,
    MJ_WS_AUTH_KEY: key, SERVE_PORT: 'tcp://127.0.0.1:' + port };
  if (env.VIEWER_EXAMPLE === "1") env.EXAMPLE_PORT = env.SERVE_PORT;
  if (image) {
    const runtime = await startRuntime(image, basename(target), env);
    closeServer = () => runtime.close();
  } else {
    const command = process.env.VIEWER_IN_IMAGE === '1'
      ? ['/usr/local/lib/base/entrypoint.sh', 'node', '/app/node_modules/serve/build/main.js',
        '--config', '/app/serve.json', '--no-port-switching', '--listen', env.SERVE_PORT, '/app/dist']
      : ['bash', 'script/ci/serve-local.sh', target];
    localServer = spawn(command[0], command.slice(1), { env, stdio: 'inherit' });
    localServer.on('error', error => { localServerError = error; });
    const exited = new Promise(resolve => localServer.once('close', resolve));
    closeServer = async () => {
      if (localServer.pid && localServer.exitCode === null) localServer.kill('SIGTERM');
      await exited;
    };
  }
  let response;
  for (let attempt = 0; attempt < 80 && !response?.ok; attempt++) {
    if (localServerError) throw localServerError;
    if (localServer && localServer.exitCode !== null) throw new Error('Viewer server exited');
    response = await fetch(viewer).catch(() => undefined);
    if (!response?.ok) await delay(250);
  }
  assert.ok(response?.ok, 'Viewer runtime did not serve the built app');
  const graphics = requireHardware
    ? ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  browser = await chromium.launch({
    headless: !recording,
    args: [...graphics, ...(recording ? ['--kiosk'] : [])],
  });
  const viewport = recording ? { width: 640, height: 360 } : { width: 960, height: 540 };
  context = await browser.newContext({ viewport });
  const page = await context.newPage();
  if (recording) await page.addInitScript(prepareCanvasCapture);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const screenshot = async page => PNG.sync.read(await page.locator('canvas').screenshot());
  const orangeCenter = ({ data, width }) => {
    let total = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 75 && data[i] > data[i + 1] * 1.45 && data[i + 1] > data[i + 2] * 1.35) {
        total += (i / 4) % width;
        count++;
      }
    }
    assert.ok(count > 100, 'Canvas did not show the orange pendulum');
    return total / count;
  };
  const url = viewer + '/?host=invalid.invalid&port=1&authKey=wrong&MJ_WS_HOST=invalid.invalid';
  async function holdModel() {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route('**/model/manifest.json', async route => {
      await gate;
      await route.continue();
    }, { times: 1 });
    return release;
  }
  async function expectModelLoading(release, expected = 'connected') {
    try {
      await page.locator('[data-status="connected"]').waitFor();
      assert.equal(await page.locator('#status').textContent(), 'Connected. Waiting for a scene…');
      await delay(5500);
      assert.equal(await page.locator('#status').getAttribute('data-status'), expected);
    } finally {
      release();
    }
  }

  if (fake) {
    const retry = await context.newPage();
    await retry.clock.install();
    let attempts = 0;
    await retry.routeWebSocket('**/ws', socket => {
      if (++attempts === 1) socket.close({ code: 1012 });
    });
    await retry.goto(url);
    await retry.locator('[data-status="disconnected"]').waitFor();
    await retry.clock.fastForward(2000);
    await retry.locator('[data-status="connecting"]').waitFor();
    assert.equal(await retry.locator('#status').textContent(), `Connecting to ${source.host}…`);
    await retry.clock.fastForward(8000);
    assert.equal(await retry.locator('#status').textContent(), 'stream stopped -- reconnecting...');
    assert.equal(await retry.locator('#status.error').count(), 0);
    await retry.close();

    const rejected = await context.newPage();
    const messages = [];
    rejected.on('console', message => messages.push(message.text()));
    await rejected.routeWebSocket('**/ws', socket => {
      socket.onMessage(() => socket.close({ code: 4401, reason: 'private reason' }));
    });
    await rejected.goto(url);
    await rejected.getByText('Authentication rejected', { exact: true }).waitFor();
    assert.ok(messages.includes(`[mjviz] dialing ws://${source.host}/ws`));
    assert.ok(messages.includes('[mjviz] Authentication rejected'));
    assert.ok(messages.every(text => !text.includes(key) && !text.includes('private reason')));
    await rejected.close();

    const startup = await context.newPage();
    const failures = [];
    startup.on('console', message => failures.push(message.text()));
    await startup.addInitScript(() => {
      window.WebSocket = class {
        constructor() { throw 'Socket blocked'; }
      };
    });
    await startup.goto(url);
    await startup.locator('[data-status="error"]').waitFor();
    assert.equal(await startup.locator('#status').textContent(), 'Error · Socket blocked');
    assert.ok(failures.includes('[mjviz] Socket blocked'));
    await startup.close();

    await page.addInitScript(() => {
      const gl = WebGL2RenderingContext.prototype;
      const draw = gl.drawElements;
      window.drawCounts = new Set();
      gl.drawElements = function (...args) {
        window.drawCounts.add(args[1]);
        return draw.apply(this, args);
      };
    });
    const releaseModel = await holdModel();
    let releaseSocket;
    const socketGate = new Promise(resolve => { releaseSocket = resolve; });
    await page.routeWebSocket('**/ws', async route => {
      await socketGate;
      route.connectToServer();
    });
    await page.goto(url);
    try {
      await page.getByText(`Connecting to ${source.host}…`, { exact: true })
        .waitFor({ timeout: 3000 });
    } finally {
      releaseSocket();
    }
    await expectModelLoading(releaseModel);
  } else {
    await page.goto(url);
  }
  await page.locator('[data-status="scene-ready"]').waitFor({ state: 'attached', timeout: 20000 });
  assert.equal(await page.locator("#status").isHidden(), true);
  if (env.VIEWER_EXAMPLE === "1") {
    assert.equal(await page.locator("#scene-panel canvas").count(), 1);
  }
  const first = await screenshot(page);
  if (fake) {
    const postIndices = 6 * 28 * (16 + 2 * 8 - 1);
    assert.ok(await page.evaluate(count => window.drawCounts.has(count), postIndices),
      'Pendulum post must draw the compiled shaft and both subdivided caps');
    const positions = [orangeCenter(first)];
    for (let i = 0; i < 5; i++) {
      await delay(200);
      positions.push(orangeCenter(await screenshot(page)));
    }
    assert.ok(Math.max(...positions) - Math.min(...positions) > 40, 'Pendulum did not move on screen');
    assert.equal(fake.authCount, 1);
    const ready = page.locator('[data-status="scene-ready"]');
    const releaseModel = await holdModel();
    fake.reload();
    await expectModelLoading(releaseModel, 'stalled');
    await ready.waitFor({ state: 'attached' });
    fake.pause(true);
    const stalled = page.locator('[data-status="stalled"]');
    await stalled.waitFor({ timeout: 6500 });
    assert.equal(await stalled.textContent(), 'MuJoCo stopped sending updates — waiting…');
    fake.reload();
    await page.locator('[data-status="connected"]').waitFor();
    assert.equal(await page.locator('#status').textContent(), 'Connected. Waiting for a scene…');
    fake.pause(false);
    await ready.waitFor({ state: 'attached' });
    assert.equal(fake.authCount, 1);
    assert.ok(await page.locator('.overlay').isHidden());
    fake.malformed();
    await page.getByText('Dropped frames 1', { exact: true }).waitFor();
    const beforeDisconnect = fake.authCount;
    fake.disconnect();
    for (let i = 0; i < 40 && fake.authCount === beforeDisconnect; i++) await delay(100);
    assert.equal(fake.authCount, beforeDisconnect + 1);
    await ready.waitFor({ state: 'attached' });

    await page.clock.install();
    fake.disconnect(4401);
    const rejected = page.locator('#status.error');
    await rejected.waitFor();
    assert.equal(await rejected.textContent(), 'Authentication rejected');
    await page.clock.fastForward(240000);
    assert.equal(await rejected.textContent(), 'Authentication rejected');
    assert.equal(fake.authCount, beforeDisconnect + 1);
    await page.reload();
    await ready.waitFor({ state: 'attached' });
    async function expectVerdict(state, text) {
      const overlay = page.locator(`#status.error[data-status="${state}"]`);
      await overlay.waitFor({ timeout: 3000 });
      assert.equal(await overlay.textContent(), text);
      const count = fake.authCount;
      await page.clock.fastForward(240000);
      assert.equal(await overlay.textContent(), text);
      assert.equal(fake.authCount, count);
    }
    fake.pause(true);
    fake.disconnect();
    const reconnecting = 'stream stopped -- reconnecting...';
    const gone = 'stream ended -- the source is gone. Reload once it is back.';
    const connections = fake.authCount;
    for (let i = 1; i <= 5; i++) {
      await page.locator('[data-status="disconnected"]').waitFor();
      await page.clock.fastForward(2000);
      await page.locator('[data-status="connected"]').waitFor();
      assert.equal(await page.locator('#status').textContent(), reconnecting);
      assert.equal(fake.authCount, connections + i);
      fake.disconnect();
    }
    await expectVerdict('source-gone', gone);
    fake.pause(false);
    await page.reload();
    await ready.waitFor({ state: 'attached' });
    fake.pause(true);
    fake.disconnect();
    await page.getByText(reconnecting, { exact: true }).waitFor();
    await page.clock.fastForward(120000);
    await expectVerdict('source-gone', gone);
    const loaded = page.waitForEvent('console', message => message.text() === '[mjviz] model loaded');
    await page.reload();
    await loaded;
    await delay(5500);
    assert.equal(await page.locator('#status').textContent(), 'Connected. Waiting for a scene…');
    await page.clock.fastForward(120000);
    await expectVerdict('never-started',
      'no video from the source -- it never started. Check that it is running, then reload.');
  } else {
    const colors = new Set();
    for (let i = 0; i < first.data.length; i += 400) colors.add(first.data.readUInt32BE(i));
    assert.ok(colors.size > 8, 'Real stream produced a blank canvas');
    let moved = false;
    for (let i = 0; i < 5 && !moved; i++) {
      await delay(250);
      moved = !(await screenshot(page)).data.equals(first.data);
    }
    assert.ok(moved, 'Real stream geometry did not move');
    if (picture) await writeFile(picture, PNG.sync.write(first));
  }
  assert.deepEqual(errors, []);
  if (recording) await captureDemo(process.env.VIEWER_CAPTURE_DIR, page, requireHardware);
  console.log('Chromium rendered nonblank, moving geoms from the configured stream');
} finally {
  try {
    await closeServer?.();
  } finally {
    await browser?.close();
    await fake?.close();
    await rm(target, { recursive: true, force: true });
  }
}
