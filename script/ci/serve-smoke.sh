#!/usr/bin/env bash
set -euo pipefail
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';

const probe = createServer();
await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
const port = probe.address().port;
await new Promise(resolve => probe.close(resolve));
const env = { ...process.env, SERVE_PORT: 'tcp://127.0.0.1:' + port };
const child = spawn('/usr/local/lib/base/entrypoint.sh', [
  'node', '/app/node_modules/serve/build/main.js', '--config', '/app/serve.json',
  '--no-port-switching', '--listen', env.SERVE_PORT, '/app/dist',
], { env, stdio: 'inherit' });
const exit = new Promise(resolve => child.once('close', resolve));
try {
  const origin = 'http://127.0.0.1:' + port;
  let response;
  for (let count = 0; count < 40 && !response; count++) {
    response = await fetch(origin).catch(() => undefined);
    if (!response) await delay(200);
  }
  assert.ok(response?.ok, 'runtime failed to serve index');
  const js = (await response.text()).match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(js, 'index has no bundle');
  const bundle = await fetch(origin + js);
  assert.equal(bundle.headers.get('cache-control'), 'no-store');
  const source = await bundle.text();
  assert.match(source, /127\.0\.0\.1/);
  assert.doesNotMatch(source, /__MJ_VIEWER_/);
  console.log('Runtime served the built viewer with injected configuration');
} finally {
  child.kill();
  await exit;
}
JS
