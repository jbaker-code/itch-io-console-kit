// source-audit.test.mjs — the exported source audits (src/tests/lib/source-audit.mjs), fed strings: every shape the scratch audit
// must catch (a kit verifier's mutations M3, a scratch folder built straight on the real temp dir, and M4, a cleanup guard
// on path.resolve(os.tmpdir()), among them) goes red, and every shape the SDK and the kits use goes through. The delete audit's
// probes stay in cleanup-guards.test.mjs, which also runs both audits over the SDK's own src/. Nothing is read, written or deleted
// except listSources' listing of this repo's own folders.
// Run: node --test src/tests/unit/source-audit.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { scratchAudit, deleteAudit, listSources } from '../lib/source-audit.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../..');
// the text below spells the calls with a § in them so this file's own code holds none of them; P drops it
const P = (s) => s.replace(/§/g, '');
const audit = (text, opts) => scratchAudit('src/tests/unit/a.test.mjs', P(text), opts);
const HEAD = "import fs from 'node:fs';\nimport os from 'node:os';\nimport path from 'node:path';\n";

test('the shapes the SDK and the kits use pass: scratchDir, scratchRoot, the realpath guard, a realpath name compared against', () => {
  assert.deepEqual(audit(HEAD + "const dir = path.join(scratchDir(ROOT, 't1-01'), `x-${process.pid}`);\n"), []);
  assert.deepEqual(audit(HEAD + "const BASE = path.join(scratchRoot(ROOT), 'kit-package');\n"), []);
  assert.deepEqual(audit(HEAD + "after(() => { for (const d of made) if (d.startsWith(fs.realpathSync(os.tmp§dir()) + path.sep)) fs.r§mSync(d, { recursive: true }); });\n"), []);
  assert.deepEqual(audit(HEAD + "if (fs.realpathSync(s).startsWith(fs.realpathSync(os.tmp§dir()) + path.sep)) cleanup();\n"), []);
  assert.deepEqual(audit(HEAD + "const TMP = fs.realpathSync(os.tmp§dir());\nif (dir.startsWith(TMP + path.sep)) cleanup();\nassert.equal(x, TMP);\n"), []);
  assert.deepEqual(audit(HEAD + "assert.equal(ctx.freeDiskDir, fs.realpathSync(os.tmp§dir()));\n"), [], 'compared against, not built on');
});

test('M3: a scratch folder built straight on the real temp dir is caught, however it is spelled', () => {
  const m3 = audit(HEAD + "const dir = path.join(fs.realpathSync(os.tmp§dir()), 'console-kit', 't1-01');\n");
  assert.equal(m3.length, 1);
  assert.match(m3[0], /^src\/tests\/unit\/a\.test\.mjs:4: a path built straight from the temp dir: use scratchRoot\(root\) \/ scratchDir\(root, \.\.\.parts\)/);
  assert.equal(audit(HEAD + "const dir = `${fs.realpathSync(os.tmp§dir())}/console-kit/t1-01`;\n").length, 1, 'in a template');
  assert.equal(audit(HEAD + "const dir = fs.realpathSync(os.tmp§dir()) + '/console-kit';\n").length, 1, 'with + text');
  assert.equal(audit(HEAD + "fs.mkdtempSync(fs.realpathSync(os.tmp§dir()) + path.sep);\n").length, 1, 'a mkdtemp right in the temp dir, even in the guard spelling');
  assert.equal(audit(HEAD + "const T = fs.realpathSync(os.tmp§dir());\nconst dir = path.join(T, 'console-kit');\n").length, 1, 'through a name');
  assert.equal(audit(HEAD + "const T = fs.realpathSync(os.tmp§dir());\nfs.mkdtempSync(`${T}/x-`);\n").length, 1, 'a name in a template');
  assert.equal(audit(HEAD + "const dir = path.join(os.tmp§dir(), 'console-kit');\n").length, 1, 'the unresolved temp dir');
  assert.equal(audit(HEAD + "const d = fs.mkdtempSync(path.join(os.tmp§dir(), 'x-'));\n").length, 1);
});

test('M4: a cleanup guard on path.resolve(os.tmpdir()) is caught (it never matches on macOS, where /var is /private/var)', () => {
  const m4 = audit(HEAD + "for (const d of made) if (path.resolve(d).startsWith(path.resolve(os.tmp§dir()) + path.sep)) fs.r§mSync(d, { recursive: true });\n");
  assert.equal(m4.length, 1);
  assert.match(m4[0], /:4: path\.resolve\(os\.tmpdir\(\)\) does not follow the temp dir's symlink \(macOS \/var is \/private\/var\), so a guard built on it never matches: compare against fs\.realpathSync\(os\.tmpdir\(\)\)/);
  assert.equal(audit(HEAD + "if (d.startsWith(os.tmp§dir() + path.sep)) go();\n").length, 1, 'the bare temp dir as a guard');
});

test('every other way to the temp dir is caught: a bare imported tmpdir(), process.env.TMPDIR / TMP / TEMP, os.tmpdir() as a cwd', () => {
  assert.equal(audit("import { tmp§dir } from 'node:os';\nconst d = tmp§dir();\n").length, 1);
  for (const name of ['TMPDIR', 'TMP', 'TEMP']) assert.match(audit(`const d = process.env.${name} + '/x';\n`).join(''), new RegExp(`process\\.env\\.${name}`));
  assert.equal(audit(HEAD + "spawnSync(process.execPath, [bin], { cwd: os.tmp§dir() });\n").length, 1);
});

test('comments, strings and other objects\' tmpdir methods are not calls; an allowed line and an exempt file pass; a file that cannot be read says so', () => {
  assert.deepEqual(audit(HEAD + "// os.tmp§dir() in a comment\n/* path.join(os.tmp§dir(), 'x') */\nconst s = 'os.tmp§dir()';\nconst t = `path.resolve(os.tmp§dir())`;\n"), []);
  assert.deepEqual(audit(HEAD + "const d = cfg.paths.tmp§dir();\n"), [], 'a method of something else');
  assert.deepEqual(audit(HEAD + "const free = disk(os.tmp§dir());   // source-audit: allow (measures free disk)\n"), []);
  assert.equal(audit(HEAD + "const free = disk(os.tmp§dir());   // source-audit allowed\n").length, 1, 'the marker has to be exact');
  assert.deepEqual(scratchAudit('src/build/scratch-root.mjs', P("function f({ tmp = os.tmp§dir() } = {}) {}\n"), { exempt: ['src/build/scratch-root.mjs'] }), []);
  assert.equal(scratchAudit('src/build/other.mjs', P("function f({ tmp = os.tmp§dir() } = {}) {}\n"), { exempt: ['src/build/scratch-root.mjs'] }).length, 1);
  assert.match(scratchAudit('src/a.mjs', 'const s = "unterminated;\n').join(''), /^src\/a\.mjs: could not be read as JavaScript/);
});

test('deleteAudit is the audit cleanup-guards.test.mjs ran before it moved: an exempt file passes, the same text elsewhere does not', () => {
  const unlink = P('fs.unl§inkSync(from);\n');
  assert.deepEqual(deleteAudit('src/build/move-aside.mjs', unlink, { exempt: ['src/build/move-aside.mjs'] }), []);
  assert.equal(deleteAudit('src/build/other.mjs', unlink, { exempt: ['src/build/move-aside.mjs'] }).length, 1);
  assert.equal(deleteAudit('src/build/move-aside.mjs', unlink).length, 1, 'no exemption unless the caller names the file');
});

test('listSources lists the .mjs / .js files under the folders named and the scripts in a bin folder, never vendor, fixtures or node_modules', () => {
  const files = listSources(ROOT, ['src']);
  assert.ok(files.includes('src/tests/lib/source-audit.mjs'));
  assert.ok(files.includes('src/build/scratch-root.mjs'));
  assert.ok(!files.some((f) => /\/(vendor|fixtures|node_modules|trailer)\//.test(f)), 'skipped folders');
  assert.ok(files.every((f) => /\.(mjs|js)$/.test(f)));
  assert.deepEqual(listSources(ROOT, ['no-such-folder']), []);
  const withBin = listSources(path.join(ROOT, 'src/tests/fixtures/console'), ['bin'], { skip: [] });
  assert.deepEqual(withBin, ['bin/fixture-itch'], 'an extensionless script in bin/');
});
