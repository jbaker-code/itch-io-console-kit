/**
 * probe-boytacean.mjs — loads a .gb/.gbc into boytacean 0.15.0 (npm, Rust to wasm-bindgen) headless in Node: the wasm
 * bytes are read from the package and passed to initSync, so nothing is fetched. Runs N frames with the scripted
 * button schedule from probe-lib.mjs and prints frame + audio statistics as JSON.
 * Usage: node probe-boytacean.mjs <path to node_modules/boytacean> <rom> [frames]
 * Output: one JSON object on stdout. Set PNG_DIR=<dir> to also write PNGs of frames 30, 100, 200, 300, 400, 500, 600 and the last.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { frameStats, audioStats, maybePng, SCHEDULE, FRAMES } from './probe-lib.mjs';

// the wasm calls host functions on `window` (panic, logger, printer, rumble, speed); Node has no window, so provide stubs
globalThis.window = { panic(m) { console.error('PANIC', m); }, loggerCallback() {}, printerCallback() {}, rumbleCallback() {}, speedCallback() {} };
const [pkg, romPath, framesArg] = process.argv.slice(2);
const frames = Number(framesArg || FRAMES);
const bt = await import(pathToFileURL(join(pkg, 'boytacean.js')).href);
const wasm = readFileSync(join(pkg, 'boytacean_bg.wasm'));
const t0 = performance.now();
bt.initSync({ module: wasm });
const rom = new Uint8Array(readFileSync(romPath));
const cgbFlag = rom[0x143];
const mode = (cgbFlag & 0x80) ? bt.GameBoyMode.Cgb : bt.GameBoyMode.Dmg;
const gb = new bt.GameBoy(mode);
bt.GameBoy.set_panic_hook_wa();
// load_unsafe(boot) allocates memory and must come before load_rom_wa; true also loads the bundled boot ROM.
// DMG: skip the boot ROM with boot() (direct jump to the post-boot state). CGB: boot() leaves a black screen in 0.15.0
// (load_boot_state is documented DMG-only), so run the bundled CGB boot ROM and pre-roll its ~420 frames unobserved.
const PREROLL = mode === bt.GameBoyMode.Cgb ? 450 : 0;
gb.load_unsafe(PREROLL > 0);
gb.load_rom_wa(rom);
if (PREROLL === 0) gb.boot();
for (let i = 0; i < PREROLL; i++) { gb.next_frame(); gb.audio_buffer_eager(true); }
const tInit = performance.now() - t0;

const KEYS = { up: bt.PadKey.Up, down: bt.PadKey.Down, left: bt.PadKey.Left, right: bt.PadKey.Right, a: bt.PadKey.A, b: bt.PadKey.B, select: bt.PadKey.Select, start: bt.PadKey.Start };
const audio = [];
const hashes = {};
let fb;
const rate = gb.audio_sampling_rate(), channels = gb.audio_channels();
const t1 = performance.now();
for (let f = 0; f < frames; f++) {
  for (const [b, down] of SCHEDULE.get(f) || []) (down ? gb.key_press(KEYS[b]) : gb.key_lift(KEYS[b]));
  gb.next_frame();
  const buf = gb.audio_buffer_eager(true); // Int16Array interleaved
  for (let i = 0; i < buf.length; i++) audio.push(buf[i] / 32768);
  fb = gb.frame_buffer_eager(); // RGB, 3 bytes per pixel
  if ([30, 100, 200, 300, 400, 500, 600, frames - 1].includes(f)) maybePng(`boytacean-${romPath.split('/').pop()}-f${f}`, toRgba(fb), 160, 144);
  if ([30, 100, 200, 300, 400, 500, 600, frames - 1].includes(f)) { const st = frameStats(toRgba(fb)); hashes[f] = st.hash + '/' + st.structHash; }
}
const tRun = performance.now() - t1;
function toRgba(rgb) {
  const out = new Uint8ClampedArray((rgb.length / 3) * 4);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) { out[j] = rgb[i]; out[j + 1] = rgb[i + 1]; out[j + 2] = rgb[i + 2]; out[j + 3] = 255; }
  return out;
}
const l = Float32Array.from(audio.filter((_, i) => i % channels === 0));
console.log(JSON.stringify({
  emulator: 'boytacean ' + '0.15.0', rom: romPath.split('/').pop(), mode: mode === bt.GameBoyMode.Cgb ? 'cgb' : 'dmg', bootPrerollFrames: PREROLL, frames,
  fbBytes: fb.length, wasmBytes: wasm.length, audioRate: rate, audioChannels: channels,
  initMs: +tInit.toFixed(1), runMs: +tRun.toFixed(1), msPerFrame: +(tRun / frames).toFixed(3),
  frame: frameStats(toRgba(fb)), checkpoints: hashes, audioL: audioStats(l), samplesPerFrame: +(l.length / frames).toFixed(1),
}, null, 1));
