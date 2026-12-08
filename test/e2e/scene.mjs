import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { startFake } from '../fake-server.mjs';
import { startRuntime } from './runtime.mjs';

const recording = process.env.RECORD_DEMO === '1';
const external = process.env.MJ_REAL_ORIGIN;
const demoPid = Number(process.env.MJ_DEMO_PID);
const picture = process.env.MJ_REAL_PICTURE;
if (picture) assert.ok(external, 'Picture evidence requires a real MuJoCo stream');
if (recording) {
  assert.ok(external, 'Recording requires MJ_REAL_ORIGIN');
  assert.ok(Number.isSafeInteger(demoPid) && demoPid > 1, 'Recording requires MJ_DEMO_PID');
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
  browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  context = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const screenshot = async page => PNG.sync.read(await page.locator('canvas').screenshot());
  const orangeCenter = ({ data, width }) => {
    let total = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] > 145 && data[i] > data[i + 1] * 1.45 && data[i + 1] > data[i + 2] * 1.35) {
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
    await page.locator('[data-status="scene-ready"]').waitFor({ state: 'attached' });
    assert.equal(await page.locator('#status').isHidden(), true);
    fake.malformed();
    await page.getByText('Dropped frames 1', { exact: true }).waitFor();
    const releaseModel = await holdModel();
    fake.reload();
    await expectModelLoading(releaseModel);
    await page.locator('[data-status="scene-ready"]').waitFor({ state: 'attached' });
    fake.disconnect();
    for (let i = 0; i < 40 && fake.authCount < 2; i++) await delay(100);
    assert.equal(fake.authCount, 2);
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
  if (recording) {
    await context.close();
    context = await browser.newContext({
      viewport: { width: 960, height: 540 },
      recordVideo: { dir: target, size: { width: 960, height: 540 } },
    });
    const demo = await context.newPage();
    await demo.goto(url);
    await demo.locator('[data-status="scene-ready"]').waitFor({ state: 'attached' });
    await delay(2300);
    process.kill(demoPid, 'SIGSTOP');
    try {
      await demo.locator('[data-status="stalled"]').waitFor({ timeout: 6500 });
      await delay(1100);
    } finally {
      process.kill(demoPid, 'SIGCONT');
    }
    await demo.locator('[data-status="scene-ready"]').waitFor({ state: 'attached' });
    await delay(2400);
    const video = demo.video();
    await context.close();
    await video.saveAs(join(process.env.VIEWER_CAPTURE_DIR ?? '.demo-artifacts', 'demo.webm'));
  }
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
