import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('declares an inline favicon to prevent an implicit favicon.ico request', () => {
  const html = readFileSync(new URL('../apps/scene-only/index.html', import.meta.url), 'utf8');
  assert.match(html, /<link\s+rel="icon"\s+href="data:[^"]*"/);
});
