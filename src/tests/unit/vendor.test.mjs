/**
 * vendor.test.mjs — the `vendor` suite (src/tools/vendor/vendor-router.mjs) driven by a kit's `vendor` spec, through a
 * copy of the fixture kit whose manifest gets a vendor spec and whose package.json pins a fake emulator package.
 *
 * The suite is generic over the spec (package, dir, from, include, refuseGlobals, checkImports, licenceFile). Here a fake
 * npm package built under os.tmpdir() stands in for an emulator: update copies its `src/` minus browser/, index.js and
 * .d.ts, refuses a version that is not the pin and a file naming a browser global (unless the kit sets
 * refuseGlobals: null, the case for a WebAssembly core's glue), writes VERSION with every file's sha256 and the tree's,
 * leaves an unchanged tree alone and moves a changed one aside; verify passes on the result and fails on a flipped
 * byte, a missing, extra or changed file, a VERSION that disagrees with the pin, a wrong package name and (when the kit
 * asks for it) a dangling relative import. A kit with `vendor: null` gets a plain refusal from both verbs. The jsnes tree
 * tests of the original kit stay with the kit.
 * Run: node --test src/tests/unit/vendor.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const PIN = '3.1.4';
const SPEC = `{
    package: 'fakecore',
    dir: 'src/vendor/fakecore',
    from: 'src',
    include: (rel) => !rel.startsWith('browser/') && !rel.endsWith('.d.ts') && rel !== 'index.js',
    refuseGlobals: /\\b(window|document|navigator|localStorage|globalThis|self|require)\\b|\\bprocess\\./,
    checkImports: true,
    licenceFile: 'LICENSE',
  }`;

const BASE = path.join(scratchRoot(SDK_ROOT), 'vendor-test', `run-${process.pid}`);
const copies = [];
const made = { push() {} };   // scratch lives under BASE, removed whole below
after(() => {
  for (const c of copies) c.cleanup();
  if (BASE.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(BASE, { recursive: true, force: true });
});

// a copy of the fixture kit with a vendor spec (patched into its manifest) and the pin in its package.json
async function kitWithVendor(spec = SPEC) {
  const copy = await copyFixtureKit();
  copies.push(copy);
  const manifest = path.join(copy.dir, 'src/kit.mjs');
  const src = fs.readFileSync(manifest, 'utf8');
  assert.ok(src.includes('vendor: null,'), 'the fixture manifest has the line this test patches');
  fs.writeFileSync(manifest, src.replace('vendor: null,', `vendor: ${spec},`));
  const pkgFile = path.join(copy.dir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
  fs.writeFileSync(pkgFile, JSON.stringify({ ...pkg, devDependencies: { fakecore: PIN } }));
  const run = (...args) => spawnSync(process.execPath, [path.join(copy.dir, 'bin/fixture-itch'), 'vendor', ...args], { cwd: copy.dir, encoding: 'utf8' });
  return { ...copy, run };
}

let n = 0;
function fakePackage({ version = PIN, files = { 'core.js': 'export default class Core {}\n' }, extra = {} } = {}) {
  const dir = path.join(BASE, `pkg-${n++}`, 'fakecore');
  fs.mkdirSync(path.join(dir, 'src/browser'), { recursive: true });
  made.push(path.dirname(dir));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'fakecore', version }));
  fs.writeFileSync(path.join(dir, 'LICENSE'), 'Apache License Version 2.0\n');
  fs.writeFileSync(path.join(dir, 'src/browser/index.js'), 'window.x = 1;\n');   // not vendored, so allowed
  fs.writeFileSync(path.join(dir, 'src/index.js'), 'export * from "./browser/index.js";\n');
  fs.writeFileSync(path.join(dir, 'src/core.d.ts'), 'export {};\n');
  for (const [f, body] of Object.entries({ ...files, ...extra })) { fs.mkdirSync(path.dirname(path.join(dir, 'src', f)), { recursive: true }); fs.writeFileSync(path.join(dir, 'src', f), body); }
  return dir;
}
const scratchOut = () => path.join(BASE, `out-${n++}`, 'tree');

async function vendored(files) {
  const k = await kitWithVendor();
  const to = scratchOut(); made.push(path.dirname(to));
  const r = k.run('update', '--from', fakePackage({ files }), '--to', to);
  assert.equal(r.status, 0, r.stderr);
  return { ...k, to };
}

test('update copies the package\'s src minus browser/, index.js and .d.ts, plus the licence, and writes VERSION', async () => {
  const k = await vendored({ 'core.js': 'export default class Core {}\n', 'lib/util.js': 'export const u = 1;\n' });
  assert.deepEqual(fs.readdirSync(k.to).sort(), ['LICENSE', 'VERSION', 'core.js', 'lib']);
  const v = JSON.parse(fs.readFileSync(path.join(k.to, 'VERSION'), 'utf8'));
  assert.equal(v.package, 'fakecore');
  assert.equal(v.version, PIN);
  assert.match(v.sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(Object.keys(v.files).sort(), ['LICENSE', 'core.js', 'lib/util.js']);
});

test('update refuses an installed version that is not the pin, and writes nothing', async () => {
  const k = await kitWithVendor();
  const to = scratchOut(); made.push(path.dirname(to));
  const r = k.run('update', '--from', fakePackage({ version: '1.0.0' }), '--to', to);
  assert.equal(r.status, 1);
  assert.match(r.stderr, new RegExp(`installed fakecore is 1\\.0\\.0 but package\\.json pins ${PIN.replace(/\./g, '\\.')}`));
  assert.equal(fs.existsSync(to), false);
});

test('update refuses a file naming a browser global (a comment is fine); a kit with refuseGlobals: null accepts it', async () => {
  const body = { 'core.js': 'export default 1;\n// window in a comment is fine\nconst w = window.innerWidth;\n' };
  const k = await kitWithVendor();
  const to = scratchOut(); made.push(path.dirname(to));
  const r = k.run('update', '--from', fakePackage({ files: body }), '--to', to);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /core\.js:3 uses window/);
  assert.doesNotMatch(r.stderr, /core\.js:2/);
  assert.equal(fs.existsSync(to), false);

  const lax = await kitWithVendor(SPEC.replace(/refuseGlobals: .*,\n/, 'refuseGlobals: null,\n'));
  const to2 = scratchOut(); made.push(path.dirname(to2));
  assert.equal(lax.run('update', '--from', fakePackage({ files: body }), '--to', to2).status, 0);
});

test('update refuses a copied file whose relative import is not in the tree (checkImports); checkImports: false lets it through', async () => {
  const body = { 'core.js': 'import { x } from "./gone.js";\nexport default x;\n' };
  const k = await kitWithVendor();
  const r = k.run('update', '--from', fakePackage({ files: body }), '--to', scratchOut());
  assert.equal(r.status, 1);
  assert.match(r.stderr, /core\.js imports \.\/gone\.js, which is not in the tree/);
  const off = await kitWithVendor(SPEC.replace('checkImports: true', 'checkImports: false'));
  const to = scratchOut(); made.push(path.dirname(to));
  assert.equal(off.run('update', '--from', fakePackage({ files: body }), '--to', to).status, 0);
  assert.equal(off.run('verify', '--dir', to).status, 0, 'verify does not chase imports either');
});

test('a second update leaves an unchanged tree alone; a changed target is replaced and the old one moved aside, not deleted', async () => {
  const k = await vendored({ 'core.js': 'export default 1;\n' });
  const from = fakePackage({ files: { 'core.js': 'export default 1;\n' } });
  const again = k.run('update', '--from', from, '--to', k.to);
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /already vendored .*unchanged/);
  fs.appendFileSync(path.join(k.to, 'core.js'), '// local edit\n');
  const third = k.run('update', '--from', from, '--to', k.to);
  assert.equal(third.status, 0, third.stderr);
  assert.match(third.stdout, /moved the old tree to /);
  assert.equal(k.run('verify', '--dir', k.to).status, 0);
  const aside = third.stdout.match(/moved the old tree to (.+)\n/)[1].trim();
  assert.match(fs.readFileSync(path.join(aside, 'core.js'), 'utf8'), /local edit/);
});

test('verify passes on a fresh tree and fails on a flipped byte naming the file', async () => {
  const k = await vendored({ 'core.js': 'export default "a long enough line to flip a byte in";\n' });
  const ok = k.run('verify', '--dir', k.to);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, new RegExp(`fakecore ${PIN.replace(/\./g, '\\.')}, \\d+ files, tree sha256 [0-9a-f]{64}, ok`));
  const f = path.join(k.to, 'core.js');
  const buf = fs.readFileSync(f); buf[10] ^= 0x01; fs.writeFileSync(f, buf);
  const r = k.run('verify', '--dir', k.to);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /changed: core\.js/);
  assert.match(r.stderr, /tree sha256 is [0-9a-f]{64}, VERSION says/);
});

test('verify fails on a changed licence, a missing file, an extra file (a .DS_Store is ignored) and a dangling import', async () => {
  const k = await vendored({ 'core.js': 'import u from "./lib/util.js";\nexport default u;\n', 'lib/util.js': 'export default 2;\n' });
  fs.appendFileSync(path.join(k.to, 'LICENSE'), ' ');
  assert.match(k.run('verify', '--dir', k.to).stderr, /changed: LICENSE/);
  fs.writeFileSync(path.join(k.to, 'LICENSE'), 'Apache License Version 2.0\n');
  fs.renameSync(path.join(k.to, 'lib/util.js'), path.join(path.dirname(k.to), 'util-moved.js'));
  const miss = k.run('verify', '--dir', k.to);
  assert.equal(miss.status, 1);
  assert.match(miss.stderr, /missing: lib\/util\.js/);
  assert.match(miss.stderr, /core\.js imports \.\/lib\/util\.js, which is not in the tree/);
  fs.renameSync(path.join(path.dirname(k.to), 'util-moved.js'), path.join(k.to, 'lib/util.js'));
  fs.writeFileSync(path.join(k.to, 'extra.js'), 'export default 1;\n');
  fs.writeFileSync(path.join(k.to, '.DS_Store'), 'finder noise');
  const extra = k.run('verify', '--dir', k.to);
  assert.equal(extra.status, 1);
  assert.match(extra.stderr, /not in VERSION: extra\.js/);
  assert.doesNotMatch(extra.stderr, /DS_Store/);
});

test('verify fails when VERSION disagrees with the pin, names another package, or is missing', async () => {
  const k = await vendored({ 'core.js': 'export default 1;\n' });
  const file = path.join(k.to, 'VERSION');
  const v = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify({ ...v, version: '0.0.9' }));
  assert.match(k.run('verify', '--dir', k.to).stderr, new RegExp(`VERSION says 0\\.0\\.9 but package\\.json pins ${PIN.replace(/\./g, '\\.')}`));
  fs.writeFileSync(file, JSON.stringify({ ...v, package: 'not-fakecore' }));
  assert.match(k.run('verify', '--dir', k.to).stderr, /VERSION names package "not-fakecore", expected fakecore/);
  const empty = scratchOut(); fs.mkdirSync(empty, { recursive: true }); made.push(path.dirname(empty));
  const r = k.run('verify', '--dir', empty);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /VERSION is missing/);
});

test('a kit with vendor: null gets a plain refusal from both verbs, and bad usage still exits 2', async () => {
  const copy = await copyFixtureKit(); copies.push(copy);
  const run = (...args) => spawnSync(process.execPath, [path.join(copy.dir, 'bin/fixture-itch'), 'vendor', ...args], { cwd: copy.dir, encoding: 'utf8' });
  for (const verb of ['update', 'verify']) {
    const r = run(verb);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /this kit has no vendored emulator \(kit\.vendor is null\)/);
  }
  const k = await kitWithVendor();
  assert.equal(k.run('verify', '--bogus').status, 2);
  assert.equal(k.run('update', '--to').status, 2);
});

test('a package whose files sit in its root (from: "") and a licence with another name are copied too', async () => {
  const k = await kitWithVendor(SPEC.replace("from: 'src'", "from: ''").replace("licenceFile: 'LICENSE'", "licenceFile: 'COPYING'").replace(/include: .*,\n/, 'include: (rel) => rel.endsWith(".js") && !rel.startsWith("src/"),\n'));
  const pkg = fakePackage({ files: {} });
  fs.writeFileSync(path.join(pkg, 'glue.js'), 'export default 1;\n');
  fs.writeFileSync(path.join(pkg, 'COPYING'), 'Apache License Version 2.0\n');
  const to = scratchOut(); made.push(path.dirname(to));
  const r = k.run('update', '--from', pkg, '--to', to);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(to, 'glue.js')) && fs.existsSync(path.join(to, 'COPYING')));
  assert.ok(!fs.existsSync(path.join(to, 'package.json')), 'only what include() accepts');
  assert.equal(k.run('verify', '--dir', to).status, 0);
});
