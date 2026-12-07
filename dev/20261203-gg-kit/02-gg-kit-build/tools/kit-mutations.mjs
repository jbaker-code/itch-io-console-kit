/**
 * kit-mutations.mjs — shows the builder's load-bearing kit unit tests can fail: copies the Game Gear kit's src/, example/,
 * scripts/, bin/, docs/ and package.json into a scratch folder (node_modules is a symlink to the kit's), applies one mutation per
 * copy, and runs the named test file there. Expected: red on every mutation, green on the unmutated copy.
 *
 *   window   mastersystem-adapter.mjs reads the picture one pixel to the right (GG_LEFT + 1)     -> emulator.test.mjs
 *   stereo   the adapter swaps left and right                                                     -> emulator.test.mjs
 *   reset    reset() keeps the machine and only clears the frame flag (no fresh power-on)         -> emulator.test.mjs
 *   cap      the audio ring is never trimmed                                                      -> emulator.test.mjs
 *   checksum rom.mjs sums the header bytes too                                                    -> rom.test.mjs
 *   region   rom.mjs lets a Master System region code through                                    -> rom.test.mjs
 *   mapper   gg.mjs marks the Codemasters mapper supported                                        -> mappers.test.mjs
 *
 * Usage: node kit-mutations.mjs --kit <itch-io-game-gear-kit> --scratch <dir under the temp dir>
 * Prints one line per case; exits 1 if any case is not as expected. Nothing in the kit is written.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (i % 2 ? acc : [...acc, [v.slice(2), all[i + 1]]]), []));
for (const k of ['kit', 'scratch']) if (!args[k]) throw new Error(`missing --${k} (usage in the header)`);
const KIT = path.resolve(args.kit);
const BASE = path.resolve(args.scratch);
const CASES = [
  ['clean', null, null, null, 'src/tests/unit/emulator.test.mjs'],
  ['window', 'src/emulator/mastersystem-adapter.mjs', 'const s = (top + y) * SCREEN_WIDTH + GG_LEFT;', 'const s = (top + y) * SCREEN_WIDTH + GG_LEFT + 1;', 'src/tests/unit/emulator.test.mjs'],
  ['stereo', 'src/emulator/mastersystem-adapter.mjs', 'left[i] = s[2 * i]; right[i] = s[2 * i + 1];', 'left[i] = s[2 * i + 1]; right[i] = s[2 * i];', 'src/tests/unit/emulator.test.mjs'],
  ['reset', 'src/emulator/mastersystem-adapter.mjs', "      if (!rom) throw new Error('no ROM is loaded');\n      start();", "      if (!rom) throw new Error('no ROM is loaded');\n      framed = false; crashed = null;", 'src/tests/unit/emulator.test.mjs'],
  ['cap', 'src/emulator/mastersystem-adapter.mjs', 'while (queued > maxBufferedSamples) {', 'while (false) {', 'src/tests/unit/emulator.test.mjs'],
  ['checksum', 'src/build/rom.mjs', 'if (i < 0x7ff0 || i > 0x7fff) sum', 'sum', 'src/tests/unit/rom.test.mjs'],
  ['region', 'src/build/rom.mjs', 'if (region && !region.gameGear) throw', 'if (false) throw', 'src/tests/unit/rom.test.mjs'],
  ['mapper', 'src/emulator/gg.mjs', "2: entry('Codemasters mapper', 'codemasters', false)", "2: entry('Codemasters mapper', 'codemasters', true)", 'src/tests/unit/mappers.test.mjs'],
];
let failed = 0;
for (const [name, file, from, to, test] of CASES) {
  const dir = path.join(BASE, name);
  for (const sub of ['src', 'example', 'scripts', 'bin', 'docs']) fs.cpSync(path.join(KIT, sub), path.join(dir, sub), { recursive: true });
  fs.copyFileSync(path.join(KIT, 'package.json'), path.join(dir, 'package.json'));
  if (!fs.existsSync(path.join(dir, 'node_modules'))) fs.symlinkSync(path.join(KIT, 'node_modules'), path.join(dir, 'node_modules'));
  if (file) {
    const p = path.join(dir, file);
    const text = fs.readFileSync(p, 'utf8');
    if (!text.includes(from)) throw new Error(`${name}: mutation target not found in ${file}`);
    fs.writeFileSync(p, text.replace(from, to));
  }
  const r = spawnSync(process.execPath, ['--test', path.join(dir, test)], { encoding: 'utf8', cwd: dir });
  const red = r.status !== 0;
  const ok = file ? red : !red;
  const fails = [...r.stdout.matchAll(/^✖ (.+?) \(\d/gm)].map((m) => m[1]).filter((t) => !t.startsWith('src/'));
  console.log(`${ok ? 'as expected' : 'NOT AS EXPECTED'}  ${name}  ${path.basename(test)} exit ${r.status}  ${(r.stdout.match(/ℹ fail \d+/) ?? ['?'])[0]}  ${[...new Set(fails)].slice(0, 3).join(' | ')}`);
  if (!ok) failed++;
}
process.exitCode = failed ? 1 : 0;
