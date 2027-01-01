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
  async function expectModelLoading(release) {
    try {
      await page.locator('[data-status="connected"]').waitFor();
      await delay(5500);
      assert.equal(await page.locator('#status').getAttribute('data-status'), 'connected',
        'watchdog must stay off while the model loads');
    } finally {
      release();
    }
  }

  if (fake) {
    const rejected = await context.newPage();
    const messages = [];
    rejected.on('console', message => messages.push(message.text()));
    await rejected.routeWebSocket('**/ws', socket => {
      socket.onMessage(() => socket.close({ code: 4401, reason: 'private reason' }));
    });
    await rejected.goto(url);
    await rejected.getByText('Error · Authentication rejected', { exact: true }).waitFor();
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
      await page.getByText(`Connecting to ${source.host}`, { exact: true })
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
    fake.pause(true);
    await page.getByText('Stalled · MuJoCo stopped sending updates — waiting…', { exact: true })
      .waitFor({ timeout: 6500 });
    fake.pause(false);
    async function expectReady() {
      await page.locator('[data-status="scene-ready"]').waitFor({ state: 'attached', timeout: 5000 });
      assert.ok(await page.locator('#status').isHidden());
      assert.ok(await page.locator('.overlay').isHidden());
    }
    async function expectLoss(scenario, modelLoadAllowance = 0) {
      const start = performance.now();
      const connections = fake.authCount;
      await page.waitForFunction(() => document.querySelector('[data-status="stalled"]')?.checkVisibility(),
        null, { timeout: 6000 + modelLoadAllowance });
      const stalled = performance.now() - start;
      await page.waitForFunction(() => {
        const overlay = document.querySelector('#status');
        return overlay.dataset.status === 'ended' && overlay.checkVisibility() &&
          overlay.textContent.includes('Reconnecting');
      }, null, { timeout: 16000 + modelLoadAllowance - stalled });
      const ended = performance.now() - start;
      assert.ok(stalled <= 6000 + modelLoadAllowance && ended <= 16000 + modelLoadAllowance);
      await page.locator('[data-status="connected"]').waitFor({ timeout: 4000 });
      assert.equal(fake.authCount, connections + 1);
      fake.pause(false);
      await expectReady();
      console.log(`${scenario} stalled after ${stalled.toFixed(0)} ms, Reconnecting after ${ended.toFixed(0)} ms, scene ready again`);
    }
    await expectReady();
    fake.pause(true);
    await expectLoss('Producer loss');

    fake.pause(true);
    await page.reload();
    await page.locator('[data-status="connected"]').waitFor();
    await expectLoss('Hello then silence', 2000);

    fake.malformed();
    await page.getByText('Dropped frames 1', { exact: true }).waitFor();
    const releaseModel = await holdModel();
    fake.reload();
    await expectModelLoading(releaseModel);
    await page.locator('[data-status="scene-ready"]').waitFor({ state: 'attached' });
    const beforeDisconnect = fake.authCount;
    fake.disconnect();
    for (let i = 0; i < 40 && fake.authCount === beforeDisconnect; i++) await delay(100);
    assert.equal(fake.authCount, beforeDisconnect + 1);
    await page.locator('[data-status="scene-ready"]').waitFor({ state: 'attached' });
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
