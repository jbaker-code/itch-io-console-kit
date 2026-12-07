// Is the prebuilt wasm's stereo order swapped (upstream fix #86 landed after the wasm was built)? Pan channel 1 hard LEFT or hard RIGHT and see which interleaved byte moves.
import fs from 'node:fs'; import path from 'node:path';
import { createBinjgbAdapter } from './proto-adapter.mjs';
const S = process.argv[2];
const Binjgb = new Function(`${fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8')}\n;return Binjgb;`)();
const a = await createBinjgbAdapter({ Binjgb, wasm: fs.readFileSync(path.join(S, 'binjgb.wasm')) });
const base = new Uint8Array(fs.readFileSync(path.join(S, 'tone.gb')));
for (const [label, nr51] of [['NR51=0x10 (channel 1 -> LEFT only, per Pan Docs)', 0x10], ['NR51=0x01 (channel 1 -> RIGHT only)', 0x01]]) {
  const rom = Uint8Array.from(base); rom[0x150 + 9] = nr51; // the ld a,$FF operand of NR51
  let sum = 0; for (let i = 0x134; i <= 0x14c; i++) sum = (sum - rom[i] - 1) & 0xff; rom[0x14d] = sum;
  a.load(rom); for (let i = 0; i < 60; i++) a.frame(); const s = a.audioSamples();
  const nz = (arr) => arr.reduce((n, v) => n + (v ? 1 : 0), 0);
  console.log(label, '-> adapter left non-zero:', nz(s.left), ' adapter right non-zero:', nz(s.right), '(adapter "left" = interleaved byte 0)');
}
