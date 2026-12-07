/**
 * phase-compare.mjs: where two emulators' checkpoint pictures differ during an animation, is it the same picture a
 * frame or two apart (where each emulator ends its frame, or input latency) or a different picture? Runs each emulator
 * through the same schedule, records the 12-bit picture hash (probe-lib frameStats gg12) of every frame in a window,
 * then, for each frame of the first emulator, finds the nearest frame of each other emulator with the same picture.
 *
 * Usage: node phase-compare.mjs --rom <file> --schedule game|lab|lab-all --from <frame> --to <frame>
 *          --mastersystem <bundle.mjs> --sandopolis <sandopolis.wasm> --gpgx <glue.js>
 * Output: one JSON object: per other emulator, a histogram { offset: count } (null = picture not found within ±6 frames).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SCHEDULES, frameStats } from './probe-lib.mjs';
import { createMastersystemDriver } from './driver-mastersystem.mjs';
import { createSandopolisDriver } from './driver-sandopolis.mjs';
import { createGpgxDriver } from './driver-gpgx.mjs';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];
for (const name of ['rom', 'schedule', 'from', 'to', 'mastersystem', 'sandopolis', 'gpgx']) if (!args[name]) throw new Error(`missing --${name}`);
const rom = new Uint8Array(readFileSync(args.rom));
const from = Number(args.from);
const to = Number(args.to);
const schedule = SCHEDULES[args.schedule];
const core = await import(pathToFileURL(resolve(args.mastersystem)).href);
const wasmBytes = readFileSync(args.sandopolis);
const makers = {
  mastersystem: async () => createMastersystemDriver({ core, rom, fileName: 'game.gg' }),
  sandopolis: () => createSandopolisDriver({ wasmBytes, rom, systemHint: 2 }),
  gpgx: () => createGpgxDriver({ glue: resolve(args.gpgx), rom }),
};

const series = {};
for (const [name, make] of Object.entries(makers)) {
  const d = await make();
  series[name] = new Map();
  for (let f = 0; f <= to + 6; f++) {
    for (const [button, down] of schedule.get(f) ?? []) d.button(button, down);
    d.frame();
    d.audio();
    if (f >= from - 6) series[name].set(f, frameStats(d.pixels()).gg12);
  }
}
const out = {};
for (const other of ['sandopolis', 'gpgx']) {
  const histogram = {};
  for (let f = from; f <= to; f++) {
    const want = series.mastersystem.get(f);
    let found = null;
    for (const off of [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6]) if (series[other].get(f + off) === want) { found = off; break; }
    histogram[found] = (histogram[found] ?? 0) + 1;
  }
  out[other] = histogram;
}
console.log(JSON.stringify({ rom: args.rom, schedule: args.schedule, from, to, offsetsVsMastersystem: out }));
