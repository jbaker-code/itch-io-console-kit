// Train 3, phase 04: the delete guard (no source file deletes except move-aside.mjs and a module's own mkdtemp cleanup), the
// scratch guard (no scratch path built from the temp dir but through scratchRoot / scratchDir; S1, 2026-12-03) and
// the CLI nits train 1 carried (config-slug on a folder with no ROM, --game "" and --game <file>, process.exit in the routers).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveGameFolder, GameFolderError } from '../../build/game-folder.mjs';
import { doctorReport } from '../../build/doctor.mjs';
import { fixtureKit, copyFixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { deleteAudit, scratchAudit } from '../lib/source-audit.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');   // the SDK root: the audit scans its src/ and names files from here
const FIX = path.join(FIXTURE_DIR, '..');
const kit = await fixtureKit();
const copy = await copyFixtureKit();
after(() => { if (copy.dir.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) copy.cleanup(); });   // the copy is under scratchRoot, which is realpath'd
const CLI = path.join(copy.dir, 'bin/fixture-itch');

// every .mjs / .js under src/, the tests included (a test deletes under os.tmpdir() too), not the vendored emulator or the trailer
// CONSOLE_KIT_SRC names another src/ folder (a mutated copy under os.tmpdir()) to scan instead
function sources(dir = process.env.CONSOLE_KIT_SRC ?? path.join(ROOT, 'src'), out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['vendor', 'trailer', 'fixtures'].includes(e.name)) sources(p, out); } else if (/\.(mjs|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

// ---- the audits live in src/tests/lib/source-audit.mjs (exported, so a kit runs the same ones over its own tree); this file runs
// them over the SDK's src/. What a file may delete, as a function of its text (the probes below feed it strings; nothing is deleted):
// see deleteAudit's header. move-aside.mjs is exempt: its own test pins the one unlink of the one copied and verified file.
const audit = (rel, text, opts = {}) => deleteAudit(rel, text, { ...opts, exempt: ['src/build/move-aside.mjs'] });
// the probes: each is a way to delete that the old line pattern let through (§ is dropped, so this file does not contain the words itself)
const P = (s) => s.replace(/§/g, '');

test('no file under src/ deletes: unlinkSync only in move-aside.mjs, rmSync only of the mkdtemp (or own per-pid test) folder with its os.tmpdir() check on the line', () => {
  const root = process.env.CONSOLE_KIT_SRC ? path.dirname(process.env.CONSOLE_KIT_SRC) : ROOT;
  const hits = [];
  for (const file of sources()) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    hits.push(...audit(rel, fs.readFileSync(file, 'utf8'), { isTest: rel.startsWith('src/tests/') }));
  }
  assert.deepEqual(hits, []);
});

test('no file under src/ builds a scratch path from the temp dir except through scratchRoot / scratchDir (scratch-root.mjs is the one place it is named)', () => {
  const root = process.env.CONSOLE_KIT_SRC ? path.dirname(process.env.CONSOLE_KIT_SRC) : ROOT;
  const hits = [];
  for (const file of sources()) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    hits.push(...scratchAudit(rel, fs.readFileSync(file, 'utf8'), { exempt: ['src/build/scratch-root.mjs'] }));
  }
  assert.deepEqual(hits, []);
});

test('the audit itself: every way past the old line pattern is caught, the allowed shapes pass', () => {
  const TMPCHK = 'fs.realpathSync(os.tmpdir()) + path.sep';
  const okSrc = P(`const s = fs.mkdtempSync(path.join(os.tmpdir(), 'x'));\nif (fs.realpathSync(s).startsWith(${TMPCHK})) fs.r§mSync(s, { recursive: true, force: true });\n`);
  assert.deepEqual(audit('src/build/a.mjs', okSrc), []);
  // an rmSync of another path on a line that carries the check text for s
  assert.equal(audit('src/build/a.mjs', P(`const s = fs.mkdtempSync(p);\nif (fs.realpathSync(s).startsWith(${TMPCHK})) fs.r§mSync(other, { recursive: true });\n`)).length, 1);
  assert.equal(audit('src/build/a.mjs', P(`const s = fs.mkdtempSync(p);\nif (fs.realpathSync(s).startsWith(${TMPCHK})) fs.r§mSync(path.join(s, '..'), { recursive: true });\n`)).length, 1);
  // a variable that was not made by mkdtemp here (a path handed in)
  assert.equal(audit('src/build/a.mjs', P(`function f(dir) { if (fs.realpathSync(dir).startsWith(${TMPCHK})) fs.r§mSync(dir, { recursive: true }); }\n`)).length, 1);
  // mkdtemp, but the check is missing
  assert.equal(audit('src/build/a.mjs', P(`const s = fs.mkdtempSync(p);\nfs.r§mSync(s, { recursive: true });\n`)).length, 1);
  assert.equal(audit('src/build/a.mjs', P(`const s = fs.mkdtempSync(p);\nfs.r§mSync(s, { recursive: true }); // startsWith(${TMPCHK})\n`)).length, 1);
  // fs/promises under any import name, fs.promises, and a method call
  assert.equal(audit('src/build/a.mjs', P(`import { r§m } from 'node:fs/promises';\nawait r§m(x, { recursive: true });\n`)).length, 2);
  assert.equal(audit('src/build/a.mjs', P(`import { r§m as gone } from 'node:fs/promises';\nawait gone(x);\n`)).length, 1);
  assert.equal(audit('src/build/a.mjs', P(`import fsp from 'node:fs/promises';\nawait fsp.r§m(x);\n`)).length, 1);
  assert.equal(audit('src/build/a.mjs', P(`await fs.promises.r§mdir(x);\n`)).length, 1);
  assert.equal(audit('src/build/a.mjs', P(`const { r§mSync: go } = require('fs');\n`)).length, 0, 'an alias needs the call too');
  assert.equal(audit('src/build/a.mjs', P(`import { r§mSync as go } from 'node:fs';\ngo(x);\n`)).length, 1);
  // a child process whose argv starts with rm, and an exported helper under any name
  assert.equal(audit('src/build/a.mjs', P(`execFileSync('r§m', ['-rf', d]);\n`)).length, 2);
  assert.equal(audit('src/build/a.mjs', P(`spawnSync('/bin/r§m', ['-rf', d]);\n`)).length, 2);
  assert.equal(audit('src/build/a.mjs', P(`execSync('r§m -rf ' + d);\n`)).length, 2);
  assert.equal(audit('src/build/a.mjs', P(`export function wipeFolder(d) { fs.r§mSync(d, { recursive: true }); }\n`)).length, 1, 'a helper that takes a folder has no mkdtemp variable to remove');
  assert.equal(audit('src/build/a.mjs', P(`fs.unl§inkSync(f); fs.rmd§irSync(d);\n`)).length, 1);
  // tests: the per-pid folder this file made, with its check; a shared parent or an unchecked one is not
  const okTest = P(`const TMP = fs.realpathSync(os.tmpdir());\nconst base = path.join(scratchRoot(SDK_ROOT), \`t-\${process.pid}\`);\nafter(() => { if (base.startsWith(TMP + path.sep)) fs.r§mSync(base, { recursive: true }); });\n`);
  assert.deepEqual(audit('src/tests/unit/a.test.mjs', okTest, { isTest: true }), []);
  assert.equal(audit('src/tests/unit/a.test.mjs', okTest.replace('process.pid', 'Date.now()'), { isTest: true }).length, 1, 'not per-pid: could be a shared folder');
  assert.equal(audit('src/tests/unit/a.test.mjs', okTest.replace('if (base.startsWith(TMP + path.sep)) ', ''), { isTest: true }).length, 1);
  assert.equal(audit('src/tests/unit/a.test.mjs', okTest.replace('TMP + path.sep', 'TMP'), { isTest: true }).length, 1, 'the check needs the separator');
  assert.equal(audit('src/tests/unit/a.test.mjs', okTest.replace("path.join(scratchRoot(SDK_ROOT), ", "path.join('/', "), { isTest: true }).length, 1, 'a per-pid folder outside os.tmpdir()');
  assert.equal(audit('src/tests/unit/a.test.mjs', okTest + P(`try { fs.rmd§irSync(path.dirname(base)); } catch {}\n`), { isTest: true }).length, 1);
  assert.equal(audit('src/tests/unit/a.test.mjs', P(`const made = [];\nconst d = fs.mkdtempSync(path.join(os.tmpdir(), 'x'));\nmade.push(d);\nafter(() => { for (const x of made) if (x.startsWith(os.tmpdir() + path.sep)) fs.r§mSync(x, { recursive: true }); });\n`), { isTest: true }).length, 0);
  assert.equal(audit('src/tests/unit/a.test.mjs', P(`const made = [];\nmade.push(process.cwd());\nafter(() => { for (const x of made) if (x.startsWith(os.tmpdir() + path.sep)) fs.r§mSync(x, { recursive: true }); });\n`), { isTest: true }).length, 1);
  // the real tree has no unlinkSync call outside move-aside.mjs (rel names the file)
  assert.equal(audit('src/build/move-aside.mjs', P(`unl§inkSync(from);\n`)).length, 0);
});

test('the banned shared delete helper is not back: no scratch.mjs, no delete-guard module', () => {
  for (const f of ['src/build/scratch.mjs', 'src/tests/unit/scratch.test.mjs']) assert.equal(fs.existsSync(path.join(ROOT, f)), false, f);
  for (const file of sources()) {
    const src = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(src, /export\s+(async\s+)?function\s+(remove|rimraf|rmrf|deleteTree|removeTree|cleanDir|removeFolder)\w*\(/, file);
  }
});

test('the routers shift to move-aside.mjs: none keeps a copy of the rename-or-copy-then-unlink dance', () => {
  for (const file of sources().filter((f) => /-router\.mjs$/.test(f))) {
    const src = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(src, /EXDEV/, path.relative(ROOT, file));
    assert.doesNotMatch(src, /path\.join\(ROOT, 'tmp\/safe-to-delete/, path.relative(ROOT, file));
  }
});

test('no router ends with process.exit(): each sets process.exitCode', () => {
  for (const file of sources().filter((f) => f.includes(`${path.sep}src${path.sep}tools${path.sep}`))) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8').replace(/\/\/.*$/gm, ''), /process\.exit\(/, path.relative(ROOT, file));
  }
});

test('nit: config-slug on a folder with no ROM no longer says "more than one ROM"', async () => {
  const o = (await doctorReport({ kit, root: FIXTURE_DIR, cwd: FIXTURE_DIR, game: path.join(FIX, 'no-rom'), json: true })).outcome;
  const slug = o.results.find((r) => r.id === 'config-slug');
  assert.equal(slug.status, 'skip');
  assert.doesNotMatch(slug.message, /more than one ROM/);
  assert.match(slug.message, /no single ROM/);
});

test('nit: --game "" is an error, not a silent fallback, in the library and on the command line', () => {
  assert.throws(() => resolveGameFolder({ kit, cwd: ROOT, root: ROOT, game: '' }), (e) => e instanceof GameFolderError && /--game needs a folder/.test(e.message));
  assert.throws(() => resolveGameFolder({ kit, cwd: ROOT, root: ROOT, game: '  ' }), /--game needs a folder/);
  assert.equal(resolveGameFolder({ kit, cwd: ROOT, root: ROOT, game: null }).source !== 'flag', true, 'null still means "no flag"');
  for (const argv of [['doctor', '--game', ''], ['config', 'get', 'title', '--game', ''], ['rom', 'info', '--game', ''], ['electron', 'stage', '--game', '']]) {
    const r = spawnSync(process.execPath, [CLI, ...argv], { encoding: 'utf8', cwd: copy.dir });
    assert.notEqual(r.status, 0, argv.join(' '));
    assert.match(`${r.stdout}${r.stderr}`, /--game needs a (folder|value)/, argv.join(' '));
  }
});

test('nit: --game <a file> says it is a file, not "no such folder"', () => {
  const file = path.join(FIX, 'good', 'game.fix');
  assert.throws(() => resolveGameFolder({ kit, cwd: ROOT, root: ROOT, game: file }), /that is a file, not a folder/);
  assert.throws(() => resolveGameFolder({ kit, cwd: ROOT, root: ROOT, game: path.join(scratchRoot(SDK_ROOT), 'no-such-folder-xyz') }), /no such folder/);
  const r = spawnSync(process.execPath, [CLI, 'doctor', '--game', file], { encoding: 'utf8', cwd: copy.dir });
  assert.notEqual(r.status, 0);
  assert.match(`${r.stdout}${r.stderr}`, /that is a file, not a folder/);
});
