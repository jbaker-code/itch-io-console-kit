import fs from 'node:fs'; import path from 'node:path';
import { createBinjgbAdapter } from './proto-adapter.mjs';
const S = process.argv[2];
const Binjgb = new Function(`${fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8')}\n;return Binjgb;`)();
const a = await createBinjgbAdapter({ Binjgb, wasm: fs.readFileSync(path.join(S, 'binjgb.wasm')) });
a.load(new Uint8Array(fs.readFileSync(path.join(S, 'squares.gbc'))));
for (let i = 0; i < 300; i++) a.frame();
const px = a.pixels(); let h = 0x811c9dc5; for (let i = 0; i < px.length; i++) { h ^= px[i]; h = Math.imul(h, 16777619) >>> 0; } console.log('node fnv1a of 300 frames (RGBA incl alpha):', h.toString(16));
