import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeFrame, validateManifest, validateHello } from '../packages/mj-core/protocol.mjs';

const hash = 'a'.repeat(64);
const manifest = { protocol: 'mjviz.v1', mujoco_version: '3.12.0', entry: 'world.xml', files: ['world.xml'], model_sha256: hash };

test('manifest and hello reject incompatible versions, unsafe paths and invalid dimensions', () => {
  assert.equal(validateManifest(manifest), manifest);
  for (const path of ['../outside', '/absolute', '%2e%2e/a', 'a\\b', 'a//b']) {
    assert.throws(() => validateManifest({ ...manifest, files: [...manifest.files, path] }));
  }
  assert.throws(() => validateManifest({ ...manifest, mujoco_version: '3.11.0' }));
  const hello = { type: 'hello', protocol: 'mjviz.v1', model_sha256: hash, nq: 1, nmocap: 1, rate_hz: 60, timestep: .002 };
  assert.equal(validateHello(hello), hello);
  assert.throws(() => validateHello({ ...hello, nq: -1 }));
});

test('little-endian state includes wrapped sequence and wxyz mocap quaternion', () => {
  const frame = new ArrayBuffer(88);
  const view = new DataView(frame);
  view.setUint32(0, 0x4d4a5331);
  view.setUint32(4, 0xffffffff, true);
  view.setFloat64(8, 1.5, true);
  view.setUint32(16, 1, true);
  view.setUint32(20, 1, true);
  [0.5, 1, 2, 3, 1, 0, 0, 0].forEach((x, i) => view.setFloat64(24 + 8 * i, x, true));
  const state = decodeFrame(frame, 1, 1);
  assert.equal(state.seq, 0xffffffff);
  assert.equal(state.time, 1.5);
  assert.deepEqual([...state.qpos, ...state.mocapPos, ...state.mocapQuat], [.5, 1, 2, 3, 1, 0, 0, 0]);
  assert.equal(decodeFrame(frame.slice(0, -1), 1, 1), null);
  assert.equal(decodeFrame(frame, 2, 1), null);
  view.setFloat64(24, NaN, true);
  assert.equal(decodeFrame(frame, 1, 1), null);
  view.setUint32(0, 0);
  assert.equal(decodeFrame(frame, 1, 1), null);
});
