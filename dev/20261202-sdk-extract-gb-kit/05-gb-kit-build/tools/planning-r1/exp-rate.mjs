import fs from 'node:fs'; import path from 'node:path';
import { createBinjgbAdapter } from './proto-adapter.mjs';
const S = process.argv[2];
const Binjgb = new Function(`${fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8')}\n;return Binjgb;`)();
const wasm = fs.readFileSync(path.join(S, 'binjgb.wasm'));
for (const rom of ['squares.gbc', 'gb-sounds.gbc']) {
  const a = await createBinjgbAdapter({ Binjgb, wasm }); a.load(new Uint8Array(fs.readFileSync(path.join(S, rom))));
  let prev = 0, rows = [];
  for (let f = 1; f <= 1200; f++) { a.frame(); if ([1, 2, 10, 60, 120, 300, 600, 1200].includes(f)) { const t = a.m._emulator_get_ticks_f64(a.m._emulator_new_simple ? 0 : 0); } }
}
// simpler: use raw module
const m = await Binjgb({ print() {}, printErr() {}, instantiateWasm(i, d) { WebAssembly.instantiate(wasm, i).then((r) => d(r.instance)); return {}; } });
for (const rom of ['squares.gbc', 'squares.gb', 'gb-sounds.gbc']) {
  const r = fs.readFileSync(path.join(S, rom)); const size = (r.length + 0x7fff) & ~0x7fff; const ptr = m._malloc(size); m.HEAPU8.fill(0, ptr, ptr + size); m.HEAPU8.set(r, ptr);
  const e = m._emulator_new_simple(ptr, size, 48000, 800, 2); m._emulator_set_default_joypad_callback(e, m._joypad_new());
  let frames = 0, audio = 0, t0 = 0, a0 = 0; const marks = {};
  while (frames < 1200) { const ev = m._emulator_run_until_f64(e, m._emulator_get_ticks_f64(e) + 70224 * 4); if (ev & 2) audio++; if (ev & 1) { frames++; if (frames === 600) { t0 = m._emulator_get_ticks_f64(e); a0 = audio; } } }
  const t1 = m._emulator_get_ticks_f64(e);
  console.log(rom, 'frames 601-1200: ticks/frame', ((t1 - t0) / 600).toFixed(2), '(70224 expected) audio samples/frame', ((audio - a0) * 800 / 600).toFixed(2), '(803.6 expected at 59.7275 fps) total ticks', t1);
  m._emulator_delete(e);
}
