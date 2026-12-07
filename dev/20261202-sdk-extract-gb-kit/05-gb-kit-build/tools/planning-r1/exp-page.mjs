/** Experiments (a) (c) and the CSP half of (b): the real binjgb wasm in Chromium from file://, in the SDK's single-file shape
 *  (asset blocks + module script), framed with several sandbox attributes, and under restrictive CSPs.
 *  Usage: node exp-page.mjs <scratchDir>   (imports Playwright read-only from the SDK's node_modules) */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { createRequire } from 'node:module';
const SDK = '/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit';
const { chromium } = createRequire(SDK + '/package.json')('@playwright/test');
const S = process.argv[2];
const b64 = (buf) => Buffer.from(buf).toString('base64').replace(/(.{76})/g, '$1\n');
const glue = fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8');
const wasm = fs.readFileSync(path.join(S, 'binjgb.wasm'));
const rom = fs.readFileSync(path.join(S, 'squares.gbc'));
const moduleCode = `
const out = { steps: {} };
const note = (k, v) => { out.steps[k] = v; };
const dec = (id) => Uint8Array.from(atob(document.getElementById(id).textContent.replace(/\\s+/g, '')), (c) => c.charCodeAt(0));
try {
  const bytes = dec('console-kit-asset-binjgb-wasm');
  note('wasmBytes', bytes.length);
  try { const mod = new WebAssembly.Module(bytes); note('syncCompile', 'ok'); const imp = { a: { a() {}, b() {}, c() { return 0; } } }; new WebAssembly.Instance(mod, imp); note('syncInstantiate', 'ok'); } catch (e) { note('syncCompile', 'FAIL ' + e.name + ': ' + e.message.slice(0, 120)); }
  const t0 = performance.now();
  const m = await Binjgb({ print() {}, printErr() {}, instantiateWasm(imports, done) { WebAssembly.instantiate(bytes, imports).then((r) => done(r.instance)); return {}; } });
  note('asyncInstantiateMs', +(performance.now() - t0).toFixed(1));
  const rom = dec('console-kit-rom'); const size = (rom.length + 0x7fff) & ~0x7fff; const ptr = m._malloc(size); m.HEAPU8.fill(0, ptr, ptr + size); m.HEAPU8.set(rom, ptr);
  const e = m._emulator_new_simple(ptr, size, 48000, 800, 2); m._emulator_set_default_joypad_callback(e, m._joypad_new());
  const fb = m._get_frame_buffer_ptr(e); let f = 0;
  while (f < 300) { const ev = m._emulator_run_until_f64(e, m._emulator_get_ticks_f64(e) + 70224 * 4); if (ev & 1) f++; }
  const px = new Uint8Array(m.HEAPU8.buffer, fb, 92160); let h = 0x811c9dc5; for (let i = 0; i < px.length; i++) { h ^= px[i]; h = Math.imul(h, 16777619) >>> 0; }
  note('frames300Fnv1a', h.toString(16)); note('heapBytes', m.HEAPU8.length);
  // can the audio path be built? (AudioContext construction does not need a gesture, resume does)
  try { const c = new AudioContext(); note('audioContext', c.state + ' ' + c.sampleRate); c.close(); } catch (e2) { note('audioContext', 'FAIL ' + e2.message); }
} catch (e) { out.error = e.name + ': ' + e.message; }
window.__result = out; try { parent.postMessage({ result: out }, '*'); } catch {}
`;
const page = (csp = '') => `<!doctype html><html><head><meta charset="utf-8">${csp ? `<meta http-equiv="Content-Security-Policy" content="${csp}">` : ''}<title>wasm probe</title></head><body>
<script type="text/plain" id="console-kit-rom" data-encoding="base64">${b64(rom)}</script>
<script type="text/plain" id="console-kit-asset-binjgb-wasm" data-encoding="base64">${b64(wasm)}</script>
<script id="console-kit-asset-binjgb-glue">${glue}</script>
<script type="module">${moduleCode}</script></body></html>`;
const variants = {
  plain: page(),
  'csp-none-wasm-allowed': page("default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval'"),
  'csp-strict-no-wasm-eval': page("default-src 'none'; script-src 'unsafe-inline'"),
  'csp-self-only': page("default-src 'self'"),
};
for (const [n, h] of Object.entries(variants)) fs.writeFileSync(path.join(S, `page-${n}.html`), h);
const results = {};
const browser = await chromium.launch();
async function runFile(name) {
  const ctx = await browser.newContext(); const p = await ctx.newPage(); const errs = []; const reqs = [];
  p.on('pageerror', (e) => errs.push(e.message.slice(0, 160))); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  p.on('request', (r) => reqs.push(r.url().slice(0, 60)));
  await p.goto('file://' + path.join(S, `page-${name}.html`));
  await p.waitForFunction(() => window.__result, null, { timeout: 60000 }).catch(() => {});
  const r = await p.evaluate(() => window.__result ?? null);
  await ctx.close(); return { r, errs, requests: reqs.length };
}
for (const n of Object.keys(variants)) results['file://' + n] = await runFile(n);
// framed from another origin over http, several sandbox attribute sets
const srv = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(req.url.startsWith('/game') ? variants.plain : req.url.startsWith('/parent') ? parentHtml(decodeURIComponent(req.url.split('?sb=')[1] ?? '')) : ''); });
const parentHtml = (sb) => `<!doctype html><body><iframe id="g" src="http://localhost:${port2}/game.html" width="768" height="720" ${sb === 'NONE' ? '' : `sandbox="${sb}"`} allow="autoplay; fullscreen; gamepad"></iframe><script>addEventListener('message',(e)=>{window.__result=e.data.result})</script>`;
const game = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(variants.plain); });
const port2 = await new Promise((r) => game.listen(0, '127.0.0.1', () => r(game.address().port)));
const parent = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(parentHtml(decodeURIComponent(new URL(req.url, 'http://x').searchParams.get('sb') ?? 'NONE'))); });
const port1 = await new Promise((r) => parent.listen(0, '127.0.0.1', () => r(parent.address().port)));
for (const sb of ['NONE', 'allow-scripts', 'allow-scripts allow-same-origin', 'allow-same-origin allow-scripts allow-popups allow-modals allow-forms allow-pointer-lock allow-top-navigation-by-user-activation allow-downloads']) {
  const ctx = await browser.newContext(); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  await p.goto(`http://127.0.0.1:${port1}/?sb=${encodeURIComponent(sb)}`);
  await p.waitForFunction(() => window.__result, null, { timeout: 60000 }).catch(() => {});
  results['iframe sandbox=' + sb.slice(0, 50)] = { r: await p.evaluate(() => window.__result ?? null), errs }; await ctx.close();
}
await browser.close(); game.close(); parent.close();
console.log(JSON.stringify(results, null, 1));
