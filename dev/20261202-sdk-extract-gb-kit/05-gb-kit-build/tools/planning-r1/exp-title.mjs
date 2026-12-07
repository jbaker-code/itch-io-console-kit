import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { createBinjgbAdapter } from './proto-adapter.mjs';
const S = process.argv[2];
const Binjgb = new Function(`${fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8')}\n;return Binjgb;`)();
const wasm = fs.readFileSync(path.join(S, 'binjgb.wasm'));
const h = (a) => crypto.createHash('sha256').update(a.pixels()).digest('hex').slice(0, 8);
for (const rom of ['squares.gbc', 'squares.gb']) {
  const out = [];
  for (const F of [30, 64, 100, 150, 200, 300, 390, 500]) {
    const res = {};
    for (const press of [false, true]) {
      const a = await createBinjgbAdapter({ Binjgb, wasm }); a.load(new Uint8Array(fs.readFileSync(path.join(S, rom))));
      for (let i = 0; i < F; i++) a.frame();
      if (press) a.button(1, 'start', true); for (let i = 0; i < 6; i++) a.frame(); if (press) a.button(1, 'start', false); for (let i = 0; i < 54; i++) a.frame();
      res[press] = h(a);
    }
    out.push(`F=${F}:${res.false === res.true ? 'same' : 'CHANGED'}`);
  }
  console.log(rom, out.join(' '));
}
