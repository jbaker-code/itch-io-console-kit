/**
 * s1-mutations.mjs — shows the SDK change S1 catches the NES port verifier's mutations M3 and M4, in scratch copies only.
 *
 *   Part A (the NES kit's own files, as the verifier mutated them): reads itch-io-nes-kit's src/tests/unit/cli.test.mjs and
 *     rom-check.test.mjs, applies M3 (cli.test's scratch: scratchDir(ROOT, 't1-01') -> a raw <realpath tmpdir>/console-kit/t1-01)
 *     and M4 (rom-check.test's cleanup guard: fs.realpathSync(os.tmpdir()) -> path.resolve(os.tmpdir())) to the text in memory,
 *     and runs the SDK's scratchAudit on the original and the mutated text.
 *   Part B (this kit's scratch-rule test, end to end): copies the Game Gear kit's src/, scripts/ and bin/ (small) into a scratch
 *     folder, applies the same two mutations to its cli.test.mjs and game-folder.test.mjs, and runs the kit's
 *     src/tests/unit/scratch-rule.test.mjs with CONSOLE_KIT_ROOT pointing at the copy: green on an unmutated copy, red on each
 *     mutation. Prints one line per case and exits 1 if any case is not as expected.
 *
 * Usage: node s1-mutations.mjs --sdk <itch-io-console-kit> --nes <itch-io-nes-kit> --kit <itch-io-game-gear-kit> --scratch <dir under the temp dir>
 * Nothing in a project folder is written; the scratch copies stay for inspection.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, v, i, all) => (i % 2 ? acc : [...acc, [v.slice(2), all[i + 1]]]), []));
for (const k of ['sdk', 'nes', 'kit', 'scratch']) if (!args[k]) throw new Error(`missing --${k} (usage in the header)`);
const { scratchAudit } = await import(pathToFileURL(path.join(path.resolve(args.sdk), 'src/tests/lib/source-audit.mjs')).href);
let failed = 0;
const report = (name, ok, detail) => { console.log(`${ok ? 'as expected' : 'NOT AS EXPECTED'}  ${name}  ${detail}`); if (!ok) failed++; };
const swap = (text, from, to) => { if (!text.includes(from)) throw new Error(`mutation target not found: ${from}`); return text.replace(from, to); };

// Part A
const NES = path.resolve(args.nes);
const cli = fs.readFileSync(path.join(NES, 'src/tests/unit/cli.test.mjs'), 'utf8');
const romCheck = fs.readFileSync(path.join(NES, 'src/tests/unit/rom-check.test.mjs'), 'utf8');
const M3 = (t, folder) => swap(t, `scratchDir(ROOT, '${folder}')`, `path.join(fs.realpathSync(os.tmpdir()), 'console-kit', '${folder}')`);
const M4 = (t) => swap(t, 'startsWith(fs.realpathSync(os.tmpdir()) + path.sep)', 'startsWith(path.resolve(os.tmpdir()) + path.sep)');
report('A0 NES cli.test.mjs as it is', scratchAudit('src/tests/unit/cli.test.mjs', cli).length === 0, JSON.stringify(scratchAudit('src/tests/unit/cli.test.mjs', cli)));
report('A0 NES rom-check.test.mjs as it is', scratchAudit('src/tests/unit/rom-check.test.mjs', romCheck).length === 0, '');
const a3 = scratchAudit('src/tests/unit/cli.test.mjs', M3(cli, 't1-01'));
report('A3 NES cli.test.mjs with M3', a3.length === 1, a3.join(' | '));
const a4 = scratchAudit('src/tests/unit/rom-check.test.mjs', M4(romCheck));
report('A4 NES rom-check.test.mjs with M4', a4.length === 1, a4.join(' | '));

// Part B
const KIT = path.resolve(args.kit);
const base = path.resolve(args.scratch);
const copyKit = (name) => {
  const dir = path.join(base, name);
  for (const sub of ['src', 'scripts', 'bin']) fs.cpSync(path.join(KIT, sub), path.join(dir, sub), { recursive: true, filter: (p) => !p.includes(`${path.sep}vendor${path.sep}`) });
  return dir;
};
const runRule = (copy) => spawnSync(process.execPath, ['--test', path.join(KIT, 'src/tests/unit/scratch-rule.test.mjs')], { encoding: 'utf8', env: { ...process.env, CONSOLE_KIT_ROOT: copy } });
const tally = (r) => `exit ${r.status}, ${(r.stdout.match(/ℹ pass \d+/) ?? ['?'])[0]}, ${(r.stdout.match(/ℹ fail \d+/) ?? ['?'])[0]}`;
const clean = runRule(copyKit('clean'));
report('B0 kit scratch-rule on an unmutated copy', clean.status === 0, tally(clean));
const m3dir = copyKit('m3');
const m3file = path.join(m3dir, 'src/tests/unit/cli.test.mjs');
fs.writeFileSync(m3file, M3(fs.readFileSync(m3file, 'utf8'), 'gg-cli'));
const r3 = runRule(m3dir);
report('B3 kit scratch-rule with M3 in cli.test.mjs', r3.status !== 0 && /a path built straight from the temp dir/.test(r3.stdout), tally(r3));
const m4dir = copyKit('m4');
const m4file = path.join(m4dir, 'src/tests/unit/game-folder.test.mjs');
fs.writeFileSync(m4file, M4(fs.readFileSync(m4file, 'utf8')));
const r4 = runRule(m4dir);
report('B4 kit scratch-rule with M4 in game-folder.test.mjs', r4.status !== 0 && /does not follow the temp dir's symlink/.test(r4.stdout), tally(r4));
process.exitCode = failed ? 1 : 0;
