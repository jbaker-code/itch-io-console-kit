import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const S = process.argv[2];
const glue = fs.readFileSync(path.join(S, 'binjgb.js'), 'utf8');
const Binjgb = new Function(`${glue}\n;return Binjgb;`)();
const wasm = fs.readFileSync(path.join(S, 'binjgb.wasm'));
const rom = fs.readFileSync(path.join(S, process.argv[3] || 'squares.gbc'));
const mk = () => Binjgb({ print() {}, printErr() {}, instantiateWasm(i, d) { WebAssembly.instantiate(wasm, i).then((r) => d(r.instance)); return {}; } });
const size = (rom.length + 0x7fff) & ~0x7fff;
function boot(m, { del, newJoy }) {
  const ptr = m._malloc(size); m.HEAPU8.fill(0, ptr, ptr + size); m.HEAPU8.set(rom, ptr);
  const e = m._emulator_new_simple(ptr, size, 48000, 800, 2);
  m._emulator_set_default_joypad_callback(e, m._joypad_new());
  return { e, ptr, fb: m._get_frame_buffer_ptr(e) };
}
function run(m, s, n) { let f = 0; while (f < n) { const ev = m._emulator_run_until_f64(s.e, m._emulator_get_ticks_f64(s.e) + 70224 * 4); if (ev & 1) f++; } return crypto.createHash('sha256').update(new Uint8Array(m.HEAPU8.buffer, s.fb, 92160)).digest('hex').slice(0, 10); }
const m = await mk();
const a = boot(m, {}); console.log('first  60:', run(m, a, 60), 'ticks', m._emulator_get_ticks_f64(a.e));
// second WITHOUT deleting the first
const b = boot(m, {}); console.log('second (first kept) 60:', run(m, b, 60), 'ticks', m._emulator_get_ticks_f64(b.e), 'fb same ptr?', a.fb === b.fb);
const m2 = await mk(); const c = boot(m2, {}); console.log('fresh module 60:', run(m2, c, 60));
// delete then new
m2._emulator_delete(c.e); const d = boot(m2, {}); console.log('after delete, new 60:', run(m2, d, 60), 'fb same ptr?', c.fb === d.fb);
