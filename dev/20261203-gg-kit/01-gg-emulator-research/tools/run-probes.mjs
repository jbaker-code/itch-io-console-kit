/**
 * run-probes.mjs: runs every probe of this round (probe.mjs for each emulator x ROM x schedule) and writes each result
 * as <out-dir>/<emulator>-<run>.json, then prints a comparison table: for every checkpoint, each emulator's 12-bit
 * picture hash (gg12), and whether all of them agree.
 *
 * Usage: node run-probes.mjs --mastersystem <bundle.mjs> --sandopolis <sandopolis.wasm> [--gpgx <glue.js>]
 *                            --roms <dir with 100-squares.gg, square-lab.gg, tone-440-left.gg, GGTestSuite.gg> --out-dir <dir>
 * Example: node run-probes.mjs --mastersystem $S/build/mastersystem.mjs --sandopolis $S/sando-web/sandopolis.wasm \
 *            --gpgx $S/pk/package/wasm/genesis_plus_gx_libretro.js --roms $S/roms --out-dir <phase>/findings/probe-output
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];
for (const name of ['mastersystem', 'sandopolis', 'roms', 'out-dir']) if (!args[name]) throw new Error(`missing --${name}`);
mkdirSync(args['out-dir'], { recursive: true });

const emulators = [['mastersystem', args.mastersystem], ['sandopolis', args.sandopolis], ...(args.gpgx ? [['gpgx', args.gpgx]] : [])];
const runs = [
  ['100-squares-game', '100-squares.gg', 'game', 1600],
  ['square-lab-lab', 'square-lab.gg', 'lab', 1200],
  ['square-lab-all', 'square-lab.gg', 'lab-all', 2400],
  ['tone', 'tone-440-left.gg', 'none', 300],
  ['ggtestsuite', 'GGTestSuite.gg', 'ggts', 1400],
];

const table = [];
for (const [run, rom, schedule, frames] of runs) {
  const results = {};
  for (const [emulator, core] of emulators) {
    const text = execFileSync(process.execPath, [join(import.meta.dirname, 'probe.mjs'), '--emulator', emulator, '--core', core, '--rom', join(args.roms, rom), '--schedule', schedule, '--frames', String(frames)], { encoding: 'utf8', maxBuffer: 1 << 26 });
    writeFileSync(join(args['out-dir'], `${emulator}-${run}.json`), text);
    results[emulator] = JSON.parse(text);
  }
  const first = Object.values(results)[0];
  for (const frame of Object.keys(first.scripted.checkpoints)) {
    const row = { run, frame: Number(frame) };
    for (const [emulator] of emulators) row[emulator] = results[emulator].scripted.checkpoints[frame].gg12;
    row.agree = new Set(emulators.map(([e]) => row[e])).size === 1;
    table.push(row);
  }
  for (const [emulator] of emulators) {
    const r = results[emulator];
    table.push({ run, frame: 'summary', [emulator]: `inputChangedAt=${r.inputChangedAt.join(',')} flash=${r.scripted.flashFrames} ms/frame=${r.scripted.msPerFrame} L=${JSON.stringify(r.scripted.audio.left)} R=${JSON.stringify(r.scripted.audio.right)}` });
  }
}
writeFileSync(join(args['out-dir'], 'comparison.json'), JSON.stringify(table, null, 1));
for (const row of table) console.log(JSON.stringify(row));
