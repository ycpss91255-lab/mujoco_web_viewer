import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { WebSocketServer } from 'ws';

const xml = await readFile(new URL('./fixtures/pendulum.xml', import.meta.url));
const entry = 'pendulum.xml';

export async function until(predicate) {
  for (let i = 0; i < 200; i++) {
    if (predicate()) return;
    await delay(20);
  }
  throw new Error('Timed out waiting for client state');
}

export async function startFake({ key = '', silentHello = false, rate = 60, model = xml, files = {} } = {}) {
  let assets = Buffer.from(model);
  const manifest = {
    protocol: 'mjviz.v1', mujoco_version: '3.12.0', entry, files: [entry, ...Object.keys(files)],
    model_sha256: createHash('sha256').update(entry).update('\0').update(assets).digest('hex'),
  };
  let manifestRequests = 0;
  let authCount = 0;
  const server = createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    const path = req.url;
    if (path === '/healthz') return res.end('ok');
    if (path === '/model/manifest.json') {
      manifestRequests++;
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(manifest));
    }
    if (path === '/model/' + entry) return res.end(assets);
    if (path.startsWith('/model/')) {
      let decoded;
      try { decoded = decodeURIComponent(path.slice(7)); }
      catch { return res.writeHead(400).end(); }
      if (decoded.startsWith('/') || /[\\\0]/.test(decoded) || decoded.split('/').includes('..')) {
        return res.writeHead(400).end();
      }
      if (Object.hasOwn(files, decoded)) return res.end(files[decoded]);
    }
    res.writeHead(404).end();
  });
  const wss = new WebSocketServer({ server, path: '/ws' });
  const authorized = new Set();
  wss.on('connection', socket => {
    function hello() {
      if (silentHello) return;
      authorized.add(socket);
      socket.send(JSON.stringify({
        type: 'hello', protocol: manifest.protocol, model_sha256: manifest.model_sha256,
        nq: 1, nmocap: 1, rate_hz: rate, timestep: .002,
      }));
    }
    const timeout = setTimeout(() => socket.close(4401, 'Auth required'), 5000);
    socket.on('close', () => {
      clearTimeout(timeout);
      authorized.delete(socket);
    });
    if (!key) {
      clearTimeout(timeout);
      hello();
      return;
    }
    socket.once('message', (bytes, binary) => {
      clearTimeout(timeout);
      let message;
      try { message = JSON.parse(bytes.toString()); } catch { /* Reject malformed auth. */ }
      if (binary || message?.type !== 'auth' || message.key !== key) return socket.close(4401, 'Auth rejected');
      authCount++;
      hello();
    });
  });
  let seq = 0;
  let paused = false;
  const start = performance.now();
  const timer = setInterval(() => {
    if (paused) return;
    const time = (performance.now() - start) / 1000;
    const frame = Buffer.alloc(88);
    frame.write('MJS1');
    frame.writeUInt32LE(seq++ >>> 0, 4);
    frame.writeDoubleLE(time, 8);
    frame.writeUInt32LE(1, 16);
    frame.writeUInt32LE(1, 20);
    [1.12 * Math.sin(2.4 * time), 1.4, 0, .36 + .2 * Math.sin(time), 1, 0, 0, 0].forEach(
      (value, i) => frame.writeDoubleLE(value, 24 + 8 * i),
    );
    for (const socket of authorized) {
      if (socket.readyState === 1 && socket.bufferedAmount === 0) socket.send(frame);
    }
  }, 1000 / rate);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    get manifestRequests() { return manifestRequests; },
    get authCount() { return authCount; },
    pause(value) { paused = value; },
    malformed() { for (const socket of authorized) socket.send(Buffer.alloc(24)); },
    disconnect(code = 1012) { for (const socket of authorized) socket.close(code); },
    reload(notify = true) {
      assets = Buffer.concat([assets, Buffer.from('\n')]);
      manifest.model_sha256 = createHash('sha256').update(entry).update('\0').update(assets).digest('hex');
      if (notify) {
        for (const socket of authorized) {
          socket.send(JSON.stringify({ type: 'model_changed', model_sha256: manifest.model_sha256 }));
        }
      }
    },
    async close() {
      clearInterval(timer);
      for (const socket of wss.clients) socket.terminate();
      wss.close();
      await new Promise(resolve => server.close(resolve));
    },
  };
}
