import { writeFile } from 'node:fs/promises';

export function prepareCanvasCapture() {
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, options) {
    if (['webgl', 'webgl2', 'experimental-webgl'].includes(type)) {
      options = { ...options, preserveDrawingBuffer: true };
    }
    return getContext.call(this, type, options);
  };
}

export async function captureDemo(directory, page, requireHardware) {
  const canvas = page.locator('canvas');
  const result = await canvas.evaluate((element, hardware) => new Promise((resolve, reject) => {
    const gl = element.getContext('webgl2') ?? element.getContext('webgl');
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const bytes = new Uint8Array(width * height * 4);
    const rgba = new Uint32Array(bytes.buffer);
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    if (hardware && (!debug || /swiftshader|llvmpipe|softpipe|software rasterizer/i.test(renderer))) {
      reject(new Error(`Hardware WebGL required, got renderer: ${renderer}`));
      return;
    }
    const samples = ['ms,hash'];
    const packets = [];
    const encoder = new VideoEncoder({
      output(chunk) {
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        let binary = '';
        for (let offset = 0; offset < bytes.length; offset += 8192) {
          binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
        }
        packets.push([chunk.timestamp, btoa(binary)]);
      },
      error: reject,
    });
    encoder.configure({
      codec: 'vp8', width, height, bitrate: 4_000_000, framerate: 60, latencyMode: 'realtime',
    });
    const timeout = setTimeout(() => reject(new Error('Timed out recording the canvas')), 15000);
    let start;
    function sample(timestamp) {
      start ??= timestamp;
      const elapsed = timestamp - start;
      if (elapsed >= 10000) {
        encoder.flush().then(() => {
          clearTimeout(timeout);
          encoder.close();
          resolve({ csv: samples.join('\n') + '\n', packets, renderer, width, height });
        }, reject);
        return;
      }
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      let hash = 2166136261;
      for (let i = 0; i < rgba.length; i++) hash = Math.imul(hash ^ rgba[i], 16777619);
      samples.push(elapsed.toFixed(6) + ',' + (hash >>> 0).toString(16).padStart(8, '0'));
      const frame = new VideoFrame(element, { timestamp: Math.round(elapsed * 1000) });
      encoder.encode(frame, { keyFrame: samples.length === 2 });
      frame.close();
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }), requireHardware, { timeout: 15000 });
  const { csv, packets, renderer, width, height } = result;
  if (packets.length !== csv.trim().split('\n').length - 1) {
    throw new Error('Expected one encoded canvas frame for every rAF hash');
  }
  const header = Buffer.alloc(32);
  header.write('DKIF');
  header.writeUInt16LE(32, 6);
  header.write('VP80', 8);
  header.writeUInt16LE(width, 12);
  header.writeUInt16LE(height, 14);
  header.writeUInt32LE(1_000_000, 16);
  header.writeUInt32LE(1, 20);
  header.writeUInt32LE(packets.length, 24);
  const frames = packets.flatMap(([timestamp, data]) => {
    const payload = Buffer.from(data, 'base64');
    const metadata = Buffer.alloc(12);
    metadata.writeUInt32LE(payload.length);
    metadata.writeBigUInt64LE(BigInt(timestamp), 4);
    return [metadata, payload];
  });
  console.log(`Canvas renderer: ${renderer}, ${width}x${height}`);
  await Promise.all([
    writeFile(directory + '/demo.ivf', Buffer.concat([header, ...frames])),
    writeFile(directory + '/canvas.csv', csv),
  ]);
}
