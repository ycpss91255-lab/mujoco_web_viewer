import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const { VIEWER_EXAMPLE, EXAMPLE_PORT = '8080', SERVE_PORT = '5174' } = process.env;
const listen = VIEWER_EXAMPLE === '1' ? EXAMPLE_PORT : SERVE_PORT;
const origin = listen.startsWith('tcp://') ? listen.replace(/^tcp:/, 'http:') : `http://localhost:${listen}`;
const index = await readFile('/app/dist/index.html');

async function check(path, expected, type) {
  const response = await fetch(new URL(path, origin), { redirect: 'manual' });
  assert.equal(response.status, 200, path);
  assert.equal(response.headers.get('cache-control'), 'no-store', path);
  assert.match(response.headers.get('content-type'), type, path);
  const body = Buffer.from(await response.arrayBuffer());
  assert.ok(body.equals(expected), `Unexpected body for ${path}`);
  console.log(`GET ${path} returned 200, no-store and the expected body`);
}

for (const path of ['/', '/some/deep/path', '/unknown', '/assets/missing.js']) {
  await check(path, index, /^text\/html\b/);
}

const asset = index.toString().match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
assert.ok(asset, 'index has no JavaScript bundle');
await check(asset, await readFile('/app/dist' + asset), /^(application|text)\/javascript\b/);
