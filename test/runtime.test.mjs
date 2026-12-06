import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('boot injection validates env and replaces all bundle markers', t => {
  const root = mkdtempSync(join(tmpdir(), 'mj-runtime-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'dist/assets'), { recursive: true });
  mkdirSync(join(root, 'templates'));
  writeFileSync(join(root, 'templates', 'entry.js.tmpl'), '__MJ_VIEWER_HOST__ __MJ_VIEWER_PORT__ __MJ_VIEWER_AUTH_KEY__');
  const run = env => spawnSync('bash', ['-eu', 'script/entrypoint.sh'], {
    encoding: 'utf8',
    env: { ...process.env, VIEWER_APP_DIR: root, VIEWER_HOST_CONFIG: join(root, 'absent.yaml'),
      MJ_WS_HOST: 'sim.local', MJ_WS_PORT: '32768', MJ_WS_AUTH_KEY: 'key_1~-', SERVE_PORT: 'tcp://127.0.0.1:32769', ...env },
  });
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(root, 'dist/assets/entry.js'), 'utf8'), 'sim.local 32768 key_1~-');
  for (const [name, value] of Object.entries({
    MJ_WS_HOST: 'bad/host', MJ_WS_PORT: '65536', MJ_WS_AUTH_KEY: 'x'.repeat(257), SERVE_PORT: '0',
  })) {
    const invalid = run({ [name]: value });
    assert.equal(invalid.status, 1);
    assert.match(invalid.stderr, new RegExp('invalid ' + name));
  }
});
