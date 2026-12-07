import fs from 'node:fs'; import path from 'node:path';
import { createBinjgbAdapter } from './proto-adapter.mjs';
const S = process.argv[2];
const Binjgb = new Function(`${fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8')}\n;return Binjgb;`)();
const a = await createBinjgbAdapter({ Binjgb, wasm: fs.readFileSync(path.join(S, 'binjgb.wasm')) });
for (const rom of ['tone.gb', 'squares.gbc']) {
  a.load(new Uint8Array(fs.readFileSync(path.join(S, rom)))); for (let i = 0; i < 120; i++) a.frame();
  const s = a.audioSamples(); let peak = 0, nz = 0, mn = 9, mx = -9; for (const v of s.left) { if (v) nz++; peak = Math.max(peak, v); mn = Math.min(mn, v); mx = Math.max(mx, v); }
  console.log(rom, 'samples', s.left.length, 'nonzero', nz, 'min', mn.toFixed(3), 'max', mx.toFixed(3));
}
