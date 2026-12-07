/**
 * probe-wasmboy.cjs — drives WasmBoy 0.7.1's raw wasm core (npm `wasmboy`, dist/core/core.untouched.wasm, 45 KB,
 * AssemblyScript, imports only env.abort) SYNCHRONOUSLY in Node, bypassing the worker-based JS lib. The lib itself was
 * also tried (headless option: loadROM and play work; per-frame control is async over worker messages), see probe-log.md.
 * Steps: instantiate; copy the ROM to CARTRIDGE_ROM_LOCATION; config(...); executeFrame() per frame; read RGB frame
 * from FRAME_LOCATION and audio from AUDIO_BUFFER_LOCATION; buttons through setJoypadState.
 * Usage: node probe-wasmboy.cjs <path to node_modules/wasmboy> <rom> [frames]
 * Output: one JSON object on stdout.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const [pkg, romPath, framesArg] = process.argv.slice(2);
const frames = Number(framesArg || 700);

// same schedule as probe-lib.mjs (duplicated: this file is CommonJS)
const SCHEDULE = new Map();
const press = (f, b) => { SCHEDULE.set(f, [[b, true]]); SCHEDULE.set(f + 4, [[b, false]]); };
press(60, 'start');
for (let f = 100, i = 0; f < 700; f += 40, i++) { press(f, 'a'); press(f + 20, i % 2 ? 'down' : 'right'); }

function stats(rgb) {
  const colours = new Set();
  for (let i = 0; i < rgb.length; i += 3) colours.add((rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2]);
  const rgba = Buffer.alloc((rgb.length / 3) * 4);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) { rgba[j] = rgb[i]; rgba[j + 1] = rgb[i + 1]; rgba[j + 2] = rgb[i + 2]; rgba[j + 3] = 255; }
  const lum = (c) => ((c >> 16) & 255) * 0.299 + ((c >> 8) & 255) * 0.587 + (c & 255) * 0.114;
  const ranked = [...colours].sort((a, b) => lum(a) - lum(b));
  const rank = new Map(ranked.map((c, i) => [c, i]));
  const idx = Buffer.alloc(rgb.length / 3);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j++) idx[j] = rank.get((rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2]);
  return { hash: crypto.createHash('sha256').update(rgba).digest('hex').slice(0, 16), structHash: crypto.createHash('sha256').update(idx).digest('hex').slice(0, 12), distinct: colours.size, nonBlackPct: +(100 * [...Array(rgb.length / 3).keys()].filter((i) => rgb[3 * i] | rgb[3 * i + 1] | rgb[3 * i + 2]).length / (rgb.length / 3)).toFixed(1), palette: [...colours].slice(0, 6).map((c) => c.toString(16).padStart(6, '0')) };
}

(async () => {
  const wasmBytes = fs.readFileSync(path.join(pkg, 'dist', 'core', 'core.untouched.wasm'));
  const t0 = performance.now();
  const { instance } = await WebAssembly.instantiate(wasmBytes, { env: { abort() { throw new Error('wasm abort'); } } });
  const x = instance.exports;
  const g = (n) => x[n].value;
  const rom = new Uint8Array(fs.readFileSync(romPath));
  const mem = () => new Uint8Array(x.memory.buffer);
  if (g('CARTRIDGE_ROM_LOCATION') + rom.length > x.memory.buffer.byteLength) throw new Error('rom does not fit in wasm memory');
  mem().set(rom, g('CARTRIDGE_ROM_LOCATION'));
  const gbc = rom[0x143] & 0x80 ? 1 : 0;
  // config(bootRom, gbc, audioBatch, graphicsBatch, timersBatch, noScanlineRender, audioAccumulate, tileRender, tileCache, audioDebug)
  x.config(0, gbc, 0, 0, 0, 0, 0, 0, 0, 0);
  const tInit = performance.now() - t0;
  const FL = g('FRAME_LOCATION'), FS = g('FRAME_SIZE'), AL = g('AUDIO_BUFFER_LOCATION');
  const joy = { up: 0, right: 0, down: 0, left: 0, a: 0, b: 0, select: 0, start: 0 };
  const hashes = {};
  const audioL = [], audioR = [];
  let last, maxSamples = 0;
  const t1 = performance.now();
  for (let f = 0; f < frames; f++) {
    for (const [b, down] of SCHEDULE.get(f) || []) { joy[b] = down ? 1 : 0; x.setJoypadState(joy.up, joy.right, joy.down, joy.left, joy.a, joy.b, joy.select, joy.start); }
    x.executeFrame();
    const n = x.getNumberOfSamplesInAudioBuffer();
    if (n > maxSamples) maxSamples = n;
    const m = mem();
    for (let i = 0; i < n; i++) { audioL.push(m[AL + 2 * i]); audioR.push(m[AL + 2 * i + 1]); }
    x.clearAudioBuffer();
    last = mem().slice(FL, FL + 160 * 144 * 3); // FRAME_SIZE (93184) is padded; the picture is 160x144 RGB
    if ([30, 100, 200, 300, 400, 500, 600, frames - 1].includes(f)) { const st = stats(last); hashes[f] = st.hash + '/' + st.structHash; }
  }
  const tRun = performance.now() - t1;
  const summ = (a) => { let mn = 255, mx = 0, nz = 0; for (const v of a) { if (v < mn) mn = v; if (v > mx) mx = v; if (v) nz++; } return { n: a.length, min: mn, max: mx, nonZeroPct: +(100 * nz / (a.length || 1)).toFixed(1) }; };
  console.log(JSON.stringify({
    emulator: 'wasmboy 0.7.1 (raw core)', rom: path.basename(romPath), gbc, frames, wasmBytes: wasmBytes.length, frameBytes: FS,
    initMs: +tInit.toFixed(1), runMs: +tRun.toFixed(1), msPerFrame: +(tRun / frames).toFixed(3),
    frame: stats(last), checkpoints: hashes, maxSamplesInOneFrame: maxSamples, audioLeftRawBytes: summ(audioL), audioRightRawBytes: summ(audioR),
  }, null, 1));
})().catch((e) => { console.log('ERR', e && e.message, String(e && e.stack).split('\n').slice(0, 5).join('\n')); process.exit(1); });
