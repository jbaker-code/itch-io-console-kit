/**
 * probe.mjs: runs one Game Gear ROM headless in Node on one candidate emulator, twice from power-on: once with the
 * scripted presses for that ROM and once with no input (the control). Prints one JSON object: the checkpoint frames of
 * both runs (hash, distinct colours, alpha), the checkpoints where the two differ (input changed the picture), the frames
 * drawn in the ROM's dropped-frame flash colour, audio statistics and the cost per frame.
 *
 * Usage: node probe.mjs --emulator mastersystem|sandopolis|gpgx --core <file> --rom <file> --schedule game|lab|none
 *                       --frames <n> [--png-dir <dir>]
 *   --core   mastersystem: the bundle from build-mastersystem-bundle.mjs; sandopolis: sandopolis.wasm;
 *            gpgx (reference only, non-commercial licence): genesis_plus_gx_libretro.js from npm romdev-core-gpgx
 *   --png-dir  also write each checkpoint of the scripted run as <dir>/<emulator>-<rom>-<frame>.png
 *
 * Example: node probe.mjs --emulator sandopolis --core $S/sando-web/sandopolis.wasm --rom $S/roms/100-squares.gg \
 *            --schedule game --frames 1600
 */
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHECKPOINTS, SCHEDULES, runProbe } from './probe-lib.mjs';
import { createMastersystemDriver } from './driver-mastersystem.mjs';
import { createSandopolisDriver } from './driver-sandopolis.mjs';
import { createGpgxDriver } from './driver-gpgx.mjs';

const args = parseArgs(process.argv.slice(2), ['emulator', 'core', 'rom', 'schedule', 'frames']);
const rom = new Uint8Array(readFileSync(args.rom));
const romName = basename(args.rom);
const frames = Number(args.frames);
const schedule = SCHEDULES[args.schedule];
if (!schedule) throw new Error(`unknown --schedule ${args.schedule}`);
const checkpoints = (CHECKPOINTS[args.schedule] ?? []).filter((f) => f < frames);

const makeDriver = await driverFactory(args.emulator, resolve(args.core), rom, romName);
const pngPrefix = `${args.emulator}-${romName.replace(/\.gg$/, '')}`;
const scripted = await runProbe({ makeDriver, schedule, checkpoints, frames, pngDir: args['png-dir'] ?? null, pngPrefix });
const control = await runProbe({ makeDriver, schedule: SCHEDULES.none, checkpoints, frames });
const inputChanged = checkpoints.filter((f) => scripted.checkpoints[f].hash !== control.checkpoints[f].hash);

console.log(JSON.stringify({
  emulator: args.emulator,
  rom: romName,
  frames,
  schedule: args.schedule,
  inputChangedAt: inputChanged,
  scripted,
  control: { checkpoints: Object.fromEntries(Object.entries(control.checkpoints).map(([f, s]) => [f, s.hash])), flashFrames: control.flashFrames },
}, null, 1));

async function driverFactory(emulator, core, romBytes, fileName) {
  if (emulator === 'mastersystem') {
    const mod = await import(pathToFileURL(core).href);
    return () => createMastersystemDriver({ core: mod, rom: romBytes, fileName });
  }
  if (emulator === 'sandopolis') {
    const wasmBytes = readFileSync(core);
    return () => createSandopolisDriver({ wasmBytes, rom: romBytes, systemHint: 2 });
  }
  if (emulator === 'gpgx') return () => createGpgxDriver({ glue: core, rom: romBytes });
  throw new Error(`unknown --emulator ${emulator}`);
}

function parseArgs(argv, required) {
  const found = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!argv[i].startsWith('--')) throw new Error(`unexpected argument ${argv[i]}`);
    found[argv[i].slice(2)] = argv[i + 1];
  }
  for (const name of required) if (!found[name]) throw new Error(`missing --${name} (usage: see the header of ${import.meta.filename})`);
  return found;
}
