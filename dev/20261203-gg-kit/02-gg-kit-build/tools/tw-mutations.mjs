/**
 * tw-mutations.mjs — test-writer r1: shows each test the test-writer added (or moved) can fail. Copies the Game Gear kit's
 * src/, example/, scripts/, bin/, docs/, dist/ and package.json into a scratch folder per case (node_modules is a symlink to
 * the kit's), applies one mutation, runs the named test file there (unit: node --test; browser: playwright, with the copy as
 * the root). Expected: red on every mutation, green on the clean copy. Nothing in the kit is written.
 *
 * Usage: node tw-mutations.mjs --kit <itch-io-game-gear-kit> --scratch <dir under the temp dir> [--only name,name]
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (i % 2 ? acc : [...acc, [v.slice(2), all[i + 1]]]), []));
for (const k of ['kit', 'scratch']) if (!args[k]) throw new Error('missing --kit / --scratch (usage in the header)');
const KIT = path.resolve(args.kit);
const BASE = path.resolve(args.scratch);
const only = args.only ? args.only.split(',') : null;
const U = 'src/tests/unit/';
const B = 'src/tests/browser/';
// [name, file, from, to, test file, kind, env]
const CASES = [
  ['clean-unit', null, null, null, U + 'emulator.test.mjs', 'unit'],
  ['region', 'src/emulator/mastersystem-adapter.mjs', "m.setRegion(header.japan ? 'japan' : 'export');", "m.setRegion('export');", U + 'emulator.test.mjs', 'unit'],
  ['checksum-codes', 'src/emulator/gg.mjs', '0xd: size(0xc000, false)', '0xd: size(0xc000)', U + 'rom.test.mjs', 'unit'],
  ['checksum-never-compared', 'src/build/rom.mjs', "else if (!declared.checksumTrusted)", "else if (true)", U + 'rom.test.mjs', 'unit'],
  ['titleFrame', 'src/kit.mjs', 'titleFrame: 80 }', 'titleFrame: 100 }', U + 'kit.test.mjs', 'unit'],
  ['delete-audit', 'src/kit.mjs', '\nexport', "\nimport fsx from 'node:fs'; export const wipe = (p) => fsx.rmSync(p, { recursive: true, force: true });\nexport", U + 'scratch-rule.test.mjs', 'unit', 'root'],
  ['scratch-straight', 'src/kit.mjs', '\nexport', "\nimport osx from 'node:os'; import pathx from 'node:path'; export const bad = pathx.join(osx.tmpdir(), 'gg-itch');\nexport", U + 'scratch-rule.test.mjs', 'unit', 'root'],
  ['clean-browser', null, null, null, B + 'selfcontained.spec.mjs', 'browser'],
  ['selfcontained', 'dist/single-file/one-hundred-squares.html', '</body>', '<script>fetch("http://x.invalid/a.js").catch(() => {})</script></body>', B + 'selfcontained.spec.mjs', 'browser', 'file'],
  ['lab-zip-white', 'src/tests/fixtures/game-lab/square-lab.gg', null, null, B + 'itch-package.spec.mjs', 'browser', 'labtone'],
];
const run = (cmd, argv, cwd, env = {}) => spawnSync(cmd, argv, { encoding: 'utf8', cwd, env: { ...process.env, ...env }, timeout: 600_000 });
let failed = 0;
for (const [name, file, from, to, test, kind, mode] of CASES) {
  if (only && !only.includes(name)) continue;
  const dir = path.join(BASE, name);
  for (const sub of ['src', 'example', 'scripts', 'bin', 'docs', 'dist']) if (fs.existsSync(path.join(KIT, sub))) fs.cpSync(path.join(KIT, sub), path.join(dir, sub), { recursive: true });
  for (const f of ['package.json', 'NOTICE', 'LICENSE']) fs.copyFileSync(path.join(KIT, f), path.join(dir, f));
  if (!fs.existsSync(path.join(dir, 'node_modules'))) fs.symlinkSync(path.join(KIT, 'node_modules'), path.join(dir, 'node_modules'));
  if (file && mode === 'labtone') {
    const { toneRom } = await import(path.join(KIT, 'src/tests/fixtures/make-rom.mjs'));
    fs.writeFileSync(path.join(dir, file), toneRom());   // a "lab" whose picture never answers button 2
  } else if (file) {
    const p = path.join(dir, file);
    const text = fs.readFileSync(p, 'utf8');
    if (!text.includes(from)) throw new Error(`${name}: mutation target not found in ${file}`);
    fs.writeFileSync(p, text.replace(from, to));
  }
  let r;
  if (kind === 'unit') r = run(process.execPath, ['--test', path.join(dir, test)], dir, mode === 'root' ? { CONSOLE_KIT_ROOT: dir } : {});
  else r = run(path.join(KIT, 'node_modules/.bin/playwright'), ['test', '--config', path.join(dir, B, 'playwright.config.mjs'), path.basename(test)], dir, mode === 'file' ? { CONSOLE_KIT_FILE: path.join(dir, file) } : {});
  const red = r.status !== 0;
  const ok = file ? red : !red;
  const fails = kind === 'unit' ? [...r.stdout.matchAll(/^\s*✖ (.+?) \(\d/gm)].map((m) => m[1]).filter((t) => !t.startsWith('src/')) : [...r.stdout.matchAll(/^\s+\d+\) .* › (.+)$/gm)].map((m) => m[1]);
  const counts = kind === 'unit' ? (r.stdout.match(/ℹ fail \d+/) ?? ['?'])[0] : (r.stdout.match(/\d+ (failed|passed)[^\n]*/g) ?? []).join(', ');
  console.log(`${ok ? 'as expected' : 'NOT AS EXPECTED'}  ${name}  ${path.basename(test)} exit ${r.status}  ${counts}  ${[...new Set(fails)].slice(0, 3).join(' | ').slice(0, 300)}`);
  if (!ok) failed++;
}
process.exitCode = failed ? 1 : 0;
