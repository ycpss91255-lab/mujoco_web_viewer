import { chromium } from 'playwright';
import fs from 'node:fs';
const [url, outDir, seconds = '10', label = 'clip'] = process.argv.slice(2);
const gpu = process.env.GPU === '1';
const W = Number(process.env.W || 960), H = Number(process.env.H || 540);
const gargs = gpu ? ['--use-gl=angle', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const browser = await chromium.launch({ headless: false, args: ['--window-position=0,0', `--window-size=${W},${H}`, '--kiosk', ...gargs] });
const page = await browser.newPage({ viewport: null });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`.slice(0, 300)));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`.slice(0, 300)));
await page.addInitScript(() => {
  const P = { raf: [], ws: [], on: false };
  window.__probe = P;
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') attrs = Object.assign({}, attrs || {}, { preserveDrawingBuffer: true });
    return gc.call(this, type, attrs);
  };
  const fnv = (u8, step) => { let h = 0x811c9dc5; for (let i = 0; i < u8.length; i += step) { h ^= u8[i]; h = Math.imul(h, 16777619); } return h >>> 0; };
  const small = document.createElement('canvas'); small.width = 480; small.height = 270;
  let sctx = null, prevPix = null, lastTs = -1;
  const readback = (ts) => {
    if (!P.on || ts === lastTs) return; lastTs = ts;
    if (window.__noread) { P.raf.push({ ts, wall: Date.now(), h: 0, diff: 0, changed: 0 }); return; }
    const c = [...document.querySelectorAll('canvas')].filter((x) => x !== small).sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (!c) return;
    sctx = sctx || small.getContext('2d', { willReadFrequently: true });
    sctx.drawImage(c, 0, 0, 480, 270);
    const pix = sctx.getImageData(0, 0, 480, 270).data;
    const h = fnv(pix, 1);
    let diff = 0, changed = 0;
    if (prevPix) { for (let i = 0; i < pix.length; i += 4) { const d = Math.abs(pix[i] - prevPix[i]) + Math.abs(pix[i + 1] - prevPix[i + 1]) + Math.abs(pix[i + 2] - prevPix[i + 2]); diff += d; if (d > 0) changed++; } }
    prevPix = new Uint8ClampedArray(pix);
    P.raf.push({ ts, wall: Date.now(), h, diff: diff / (480 * 270), changed });
  };
  const rafOrig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => rafOrig((ts) => { cb(ts); try { readback(ts); } catch (e) { P.err = String(e); } });
  const WS = window.WebSocket;
  window.WebSocket = function (...a) {
    const s = new WS(...a); let prev = null;
    s.addEventListener('message', (ev) => {
      if (!P.on || !(ev.data instanceof ArrayBuffer || ev.data instanceof Blob)) return;
      const handle = (buf) => { const u8 = new Uint8Array(buf, 24); const h = fnv(u8, 1); P.ws.push({ wall: Date.now(), t: performance.now(), changed: prev !== null && h !== prev ? 1 : 0, simt: new DataView(buf).getFloat64(8, true), q: Array.from(new Float64Array(buf.slice(24, 24 + 8 * Math.min(new DataView(buf).getUint32(16, true), 64)))).map((v) => Math.round(v * 1e5) / 1e5) }); prev = h; };
      if (ev.data instanceof ArrayBuffer) handle(ev.data); else ev.data.arrayBuffer().then(handle);
    });
    return s;
  };
  window.WebSocket.prototype = WS.prototype; Object.assign(window.WebSocket, { OPEN: 1, CLOSED: 3, CONNECTING: 0, CLOSING: 2 });
});
if (process.env.NOREAD === '1') await page.addInitScript(() => { window.__noread = true; });
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.waitForTimeout(Number(process.env.SETTLE || 10) * 1000);
const glinfo = await page.evaluate(() => { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); const e = g && g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; });
await page.evaluate(() => { window.__probe.on = true; });
const startWall = Date.now();
fs.writeFileSync(`${outDir}/${label}-ready`, String(startWall));
await page.waitForTimeout(Number(seconds) * 1000);
const P = await page.evaluate(() => { window.__probe.on = false; return { raf: window.__probe.raf, ws: window.__probe.ws, err: window.__probe.err || null }; });
await page.screenshot({ path: `${outDir}/${label}-screenshot.png` });
const text = await page.evaluate(() => document.body.innerText.slice(0, 500));
fs.writeFileSync(`${outDir}/${label}-probe.json`, JSON.stringify({ url, gl: glinfo, startWall, seconds: Number(seconds), W, H, text, logs: logs.slice(0, 30), ...P }));
console.log(JSON.stringify({ gl: glinfo, raf: P.raf.length, ws: P.ws.length, err: P.err }));
await browser.close();
