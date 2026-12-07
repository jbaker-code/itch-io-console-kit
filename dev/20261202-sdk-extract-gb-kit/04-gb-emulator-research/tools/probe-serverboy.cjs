/**
 * probe-serverboy.cjs — drives serverboy 0.0.7 (npm, pure JavaScript headless core derived from GameBoy-Online, GPL-2)
 * in Node with the same scripted button schedule as the other probes, 700 frames, and prints frame + audio stats.
 * Serverboy's keys are held for ONE doFrame() only, so the probe re-presses a held key every frame.
 * Usage: node probe-serverboy.cjs <path to node_modules/serverboy> <rom> [frames]
 * Output: one JSON object on stdout.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const [pkg, romPath, framesArg] = process.argv.slice(2);
const frames = Number(framesArg || 700);
const Gameboy = require(path.join(pkg, 'src', 'interface.js'));

const SCHEDULE = new Map();
const press = (f, b) => { SCHEDULE.set(f, [[b, true]]); SCHEDULE.set(f + 4, [[b, false]]); };
press(60, 'start');
for (let f = 100, i = 0; f < 700; f += 40, i++) { press(f, 'a'); press(f + 20, i % 2 ? 'down' : 'right'); }

const t0 = performance.now();
const gb = new Gameboy();
gb.loadRom(fs.readFileSync(romPath));
const tInit = performance.now() - t0;
const held = new Set();
const hashes = {};
let audioN = 0, audioNonZero = 0, audioPeak = 0, audioMin = Infinity, audioMax = -Infinity, firstAudio = null;
const stats = (px) => {
  const colours = new Set();
  for (let i = 0; i < px.length; i += 4) colours.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
  return { hash: crypto.createHash('sha256').update(Buffer.from(px)).digest('hex').slice(0, 16), distinct: colours.size };
};
const t1 = performance.now();
let screen;
for (let f = 0; f < frames; f++) {
  for (const [b, down] of SCHEDULE.get(f) || []) (down ? held.add(b) : held.delete(b));
  if (held.size) gb.pressKeys([...held].map((k) => k.toUpperCase()));
  gb.doFrame();
  const a = gb.getAudio();
  if (a && a.length) {
    if (!firstAudio) firstAudio = { type: Object.prototype.toString.call(a), length: a.length, sample: Array.from(a.slice ? a.slice(0, 6) : []) };
    for (const v of a) { audioN++; if (v) audioNonZero++; if (Math.abs(v) > audioPeak) audioPeak = Math.abs(v); if (v < audioMin) audioMin = v; if (v > audioMax) audioMax = v; }
  }
  screen = gb.getScreen();
  if ([30, 100, 200, 300, 400, 500, 600, frames - 1].includes(f)) hashes[f] = stats(screen).hash;
}
const tRun = performance.now() - t1;
console.log(JSON.stringify({ emulator: 'serverboy 0.0.7', rom: path.basename(romPath), frames, screenLength: screen.length, initMs: +tInit.toFixed(1), runMs: +tRun.toFixed(1), msPerFrame: +(tRun / frames).toFixed(3), frame: stats(screen), checkpoints: hashes, audio: { n: audioN, nonZero: audioNonZero, peakAbs: audioPeak, min: audioMin, max: audioMax, first: firstAudio } }, null, 1));
