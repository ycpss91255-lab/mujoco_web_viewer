export const PROTOCOL = 'mjviz.v1';
export const MUJOCO_VERSION = '3.12.0';

export function validHash(value) {
  return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

function safePath(path) {
  return typeof path === 'string' && !/[\\%\u0000-\u001f]/.test(path) &&
    path.split('/').every(part => part && part !== '.' && part !== '..');
}

export function validateManifest(manifest) {
  if (manifest?.protocol !== PROTOCOL || manifest.mujoco_version !== MUJOCO_VERSION ||
      !validHash(manifest.model_sha256) || !Array.isArray(manifest.files) ||
      !manifest.files.every(safePath) || !manifest.files.includes(manifest.entry) ||
      new Set(manifest.files).size !== manifest.files.length) {
    throw new Error('Invalid mjviz model manifest');
  }
  return manifest;
}

function uint32(value) {
  return Number.isInteger(value) && value >= 0 && value <= 0xffffffff;
}

export function validateHello(hello) {
  if (hello?.type !== 'hello' || hello.protocol !== PROTOCOL || !validHash(hello.model_sha256) ||
      !uint32(hello.nq) || !uint32(hello.nmocap) || !Number.isInteger(hello.rate_hz) ||
      hello.rate_hz < 1 || hello.rate_hz > 1000 ||
      !Number.isFinite(hello.timestep) || hello.timestep <= 0) {
    throw new Error('Invalid mjviz hello');
  }
  return hello;
}

export function decodeFrame(buffer, nq, nmocap) {
  const count = nq + 7 * nmocap;
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 24 ||
      buffer.byteLength !== 24 + 8 * count) return null;

  const view = new DataView(buffer);
  if (view.getUint32(0) !== 0x4d4a5331 || view.getUint32(16, true) !== nq ||
      view.getUint32(20, true) !== nmocap) return null;

  const time = view.getFloat64(8, true);
  if (!Number.isFinite(time)) return null;
  const values = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    const value = view.getFloat64(24 + 8 * i, true);
    if (!Number.isFinite(value)) return null;
    values[i] = value;
  }
  return {
    seq: view.getUint32(4, true),
    time,
    qpos: values.subarray(0, nq),
    mocapPos: values.subarray(nq, nq + 3 * nmocap),
    mocapQuat: values.subarray(nq + 3 * nmocap),
  };
}
