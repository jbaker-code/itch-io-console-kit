import fs from 'node:fs'; import path from 'node:path';
import { createBinjgbAdapter } from './proto-adapter.mjs';
const S = process.argv[2];
const Binjgb = new Function(`${fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8')}\n;return Binjgb;`)();
const wasm = fs.readFileSync(path.join(S, 'binjgb.wasm'));
const a = await createBinjgbAdapter({ Binjgb, wasm });
const rom = new Uint8Array(0x8000); rom[0x100] = 0xdd; // invalid opcode at entry point
a.load(rom);
for (let i = 0; i < 3; i++) { try { a.frame(); console.log('frame', i, 'ran'); } catch (e) { console.log('frame', i, 'threw', e.constructor.name, String(e.message).slice(0, 80)); } }
// after a trap, does a good ROM still run on the same instance?
try { a.load(new Uint8Array(fs.readFileSync(path.join(S, 'squares.gbc')))); for (let i = 0; i < 5; i++) a.frame(); console.log('good ROM after trap: ran'); } catch (e) { console.log('good ROM after trap threw', e.constructor.name, String(e.message).slice(0, 80)); }
