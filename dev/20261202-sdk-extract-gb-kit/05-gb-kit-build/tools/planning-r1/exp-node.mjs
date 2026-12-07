// Experiment (d): Node gets the wasm. Glue evaluated from its TEXT (no require, works under "type":"module"), wasm read from disk.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { createBinjgbAdapter } from './proto-adapter.mjs';
const S = process.argv[2];
const glue = fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8');
const Binjgb = new Function(`${glue}\n;return Binjgb;`)();
const wasm = fs.readFileSync(path.join(S, 'binjgb.wasm'));
const t0 = performance.now();
const a = await createBinjgbAdapter({ Binjgb, wasm });
console.log('create ms', (performance.now() - t0).toFixed(1), 'heap bytes', a.m.HEAPU8.length);
const h = (a) => crypto.createHash('sha256').update(a.pixels()).digest('hex').slice(0, 12);
for (const rom of ['squares.gbc', 'squares.gb']) {
  a.load(new Uint8Array(fs.readFileSync(path.join(S, rom))));
  const px = a.pixels(); console.log(rom, 'before frame alpha', px[3], 'rgb0', px.slice(0, 3).join(','));
  a.frame(); const p1 = a.pixels(); console.log(' after frame 1 alpha', p1[3], 'px0', [...p1.slice(0, 4)].join(','), 'distinct alpha', new Set([...p1].filter((_, i) => i % 4 === 3)).size);
  const t = performance.now(); for (let i = 0; i < 300; i++) a.frame(); console.log(' 300 frames ms', (performance.now() - t).toFixed(0), 'hash', h(a));
  const s = a.audioSamples(); console.log(' audio', s.left.length, s.sampleRate, 'samples per frame', (s.left.length / 301).toFixed(1));
  a.reset(); for (let i = 0; i < 301; i++) a.frame(); console.log(' after reset+301 frames hash', h(a), '(equal to a fresh run if same as above 300+1? compare separately)');
}
// ROM size limits: pad squares.gbc to N banks, set rom-size code + MBC5
for (const [code, mb] of [[5, 1], [6, 2], [7, 4], [8, 8]]) {
  const b = new Uint8Array(mb * 1024 * 1024); b.set(fs.readFileSync(path.join(S, 'squares.gbc'))); b[0x147] = 0x19; b[0x148] = code;
  try { a.load(b); a.frame(); a.frame(); console.log(mb + ' MB ROM: ok, heap', a.m.HEAPU8.length); } catch (err) { console.log(mb + ' MB ROM: FAIL', String(err.message).slice(0, 120)); }
}
// repeated create/destroy leak check
a.load(new Uint8Array(fs.readFileSync(path.join(S, 'squares.gbc'))));
for (let i = 0; i < 200; i++) a.reset(); a.frame(); console.log('200 resets ok, heap', a.m.HEAPU8.length);
// bad ROMs
for (const [name, bytes] of [['empty', new Uint8Array(0)], ['short 0x200', new Uint8Array(0x200)], ['zeros 32K', new Uint8Array(0x8000)]]) {
  try { a.load(bytes); a.frame(); console.log(name, 'accepted (!)'); } catch (err) { console.log(name, 'throws:', String(err.message).slice(0, 100)); }
}
