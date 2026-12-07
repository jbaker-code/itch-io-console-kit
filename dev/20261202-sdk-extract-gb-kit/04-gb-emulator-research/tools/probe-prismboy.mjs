/**
 * probe-prismboy.mjs — loads a .gb/.gbc into @slurrps/prismboy 1.1.0 (a single-file ES module bundle, TypeScript
 * source, zero runtime deps) headless in Node, runs N frames with the scripted button schedule from probe-lib.mjs
 * and prints frame + audio statistics as JSON.
 * Node shims needed: a minimal global ImageData (the PPU allocates its frame buffer with it). Audio has no public
 * accessor, so this reads the APU's private ring buffer through gb.apu.popSample() after enableSound(); the audio is MONO.
 * Usage: node probe-prismboy.mjs <path to node_modules/@slurrps/prismboy> <rom> [frames] [bootRom=0|1]
 * Output: one JSON object on stdout. PNG_DIR=<dir> also writes frame PNGs.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { frameStats, audioStats, maybePng, SCHEDULE, FRAMES } from './probe-lib.mjs';

globalThis.ImageData = class ImageData {
  constructor(a, w, h) { if (typeof a === 'number') { h = w; w = a; a = new Uint8ClampedArray(w * h * 4); } this.data = a; this.width = w; this.height = h ?? a.length / 4 / w; }
};
const [pkg, romPath, framesArg, bootArg] = process.argv.slice(2);
const frames = Number(framesArg || FRAMES);
const useBootRom = bootArg === '1';
const bundle = readFileSync(join(pkg, 'dist', 'gameboy.js'));
const { GameBoy, Button } = await import(pathToFileURL(join(pkg, 'dist', 'gameboy.js')).href);
const t0 = performance.now();
const gb = new GameBoy({ useBootRom });
gb.loadRom(new Uint8Array(readFileSync(romPath)));
gb.enableSound(); // no AudioContext in Node: this only sets soundEnabled, so samples go to the ring buffer
const tInit = performance.now() - t0;
const B = { up: Button.Up, down: Button.Down, left: Button.Left, right: Button.Right, a: Button.A, b: Button.B, select: Button.Select, start: Button.Start };
const audio = [];
const hashes = {};
const t1 = performance.now();
const snap = () => new Uint8ClampedArray(gb.getFrameBuffer().data);
for (let f = 0; f < frames; f++) {
  for (const [b, down] of SCHEDULE.get(f) || []) (down ? gb.pressButton(B[b]) : gb.releaseButton(B[b]));
  gb.stepFrame();
  while (gb.apu.bufCount > 0) audio.push(gb.apu.popSample());
  if ([30, 100, 200, 300, 400, 500, 600, frames - 1].includes(f)) { const px = snap(); maybePng(`prismboy-${romPath.split('/').pop()}-f${f}`, px, 160, 144); { const st = frameStats(px); hashes[f] = st.hash + '/' + st.structHash; } }
}
const tRun = performance.now() - t1;
console.log(JSON.stringify({
  emulator: '@slurrps/prismboy 1.1.0', rom: romPath.split('/').pop(), cgbMode: gb.cgbMode, useBootRom, frames, bundleBytes: bundle.length,
  initMs: +tInit.toFixed(1), runMs: +tRun.toFixed(1), msPerFrame: +(tRun / frames).toFixed(3),
  frame: frameStats(snap()), checkpoints: hashes, audioMono: audioStats(Float32Array.from(audio)), samplesPerFrame: +(audio.length / frames).toFixed(1),
}, null, 1));
