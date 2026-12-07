/**
 * probe-binjgb.mjs — loads a .gb/.gbc into binjgb's prebuilt docs/binjgb.js + binjgb.wasm headless in Node (no DOM;
 * the wasm bytes are handed in through the Module.instantiateWasm hook so nothing is fetched), runs N frames with the scripted button
 * schedule from probe-lib.mjs, prints frame + audio statistics as JSON.
 * Usage: node probe-binjgb.mjs <binjgbDocsDir> <rom> [frames]
 * Output: one JSON object on stdout. Set PNG_DIR=<dir> to also write PNGs of frames 30, 100, 200, 300, 400, 500, 600 and the last.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { frameStats, audioStats, maybePng, SCHEDULE, FRAMES } from './probe-lib.mjs';

const [docs, romPath, framesArg] = process.argv.slice(2);
const frames = Number(framesArg || FRAMES);
const require = createRequire(import.meta.url);
const Binjgb = require(join(docs, 'binjgb.js'));
const wasmBinary = readFileSync(join(docs, 'binjgb.wasm'));
const t0 = performance.now();
// the glue ignores Module.wasmBinary (it declares its own `var wasmBinary`), so use the standard instantiateWasm hook
const m = await Binjgb({ instantiateWasm(imports, done) { WebAssembly.instantiate(wasmBinary, imports).then((r) => done(r.instance)); return {}; } });
const tInit = performance.now() - t0;

const rom = readFileSync(romPath);
const size = (rom.length + 0x7fff) & ~0x7fff;
const ptr = m._malloc(size);
m.HEAPU8.fill(0, ptr, ptr + size);
m.HEAPU8.set(rom, ptr);
const RATE = 48000, AUDIO_FRAMES = 800;
const e = m._emulator_new_simple(ptr, size, RATE, AUDIO_FRAMES, 2);
if (!e) throw new Error('Invalid ROM');
// buttons only reach the core through a joypad callback; without this the _set_joyp_* calls are ignored
m._emulator_set_default_joypad_callback(e, m._joypad_new());
const EVENT_NEW_FRAME = 1, EVENT_AUDIO_BUFFER_FULL = 2;
const setters = { up: m._set_joyp_up, down: m._set_joyp_down, left: m._set_joyp_left, right: m._set_joyp_right, a: m._set_joyp_A, b: m._set_joyp_B, select: m._set_joyp_select, start: m._set_joyp_start };
const fbPtr = m._get_frame_buffer_ptr(e), fbSize = m._get_frame_buffer_size(e);
const audPtr = m._get_audio_buffer_ptr(e), audCap = m._get_audio_buffer_capacity(e);
const left = [], right = [];
const hashes = {};
const t1 = performance.now();
for (let f = 0; f < frames; f++) {
  for (const [b, down] of SCHEDULE.get(f) || []) setters[b](e, down ? 1 : 0);
  for (;;) {
    const ev = m._emulator_run_until_f64(e, m._emulator_get_ticks_f64(e) + 70224 * 4);
    if (ev & EVENT_AUDIO_BUFFER_FULL) {
      const a = new Uint8Array(m.HEAPU8.buffer, audPtr, audCap); // interleaved L,R u8
      for (let i = 0; i < AUDIO_FRAMES; i++) { left.push(a[2 * i]); right.push(a[2 * i + 1]); }
    }
    if (ev & EVENT_NEW_FRAME) break;
  }
  if ([30, 100, 200, 300, 400, 500, 600, frames - 1].includes(f)) maybePng(`binjgb-${romPath.split('/').pop()}-f${f}`, new Uint8ClampedArray(m.HEAPU8.buffer.slice(fbPtr, fbPtr + fbSize)), 160, 144);
  if ([30, 100, 200, 300, 400, 500, 600, frames - 1].includes(f)) { const st = frameStats(new Uint8ClampedArray(m.HEAPU8.buffer.slice(fbPtr, fbPtr + fbSize))); hashes[f] = st.hash + '/' + st.structHash; }
}
const tRun = performance.now() - t1;
const fb = new Uint8ClampedArray(m.HEAPU8.buffer.slice(fbPtr, fbPtr + fbSize));
const norm = (arr) => Float32Array.from(arr, (v) => v / 255);
console.log(JSON.stringify({
  emulator: 'binjgb', rom: romPath.split('/').pop(), frames, fbBytes: fbSize, wasmBytes: wasmBinary.length,
  initMs: +tInit.toFixed(1), runMs: +tRun.toFixed(1), msPerFrame: +(tRun / frames).toFixed(3),
  frame: frameStats(fb), checkpoints: hashes,
  audioL: audioStats(norm(left)), audioR: audioStats(norm(right)), rawAudioSample: left.slice(0, 5).concat(left.slice(-5)),
}, null, 1));
