/**
 * stranger.test.mjs — the stranger test: install the kit the way a stranger does and prove the six things the first consumer
 * found broken stay fixed. Not part of `npm test` (it packs, installs and runs a full build, a few minutes and a few hundred
 * MB); run it with `npm run test:stranger`.
 *
 * On the Fixture Pocket kit, never a real console. `npm pack` the SDK and the fixture kit, install the kit tarball into an empty
 * project under <real tmpdir>/itch-io-console-kit/stranger/<run>/, then, in order:
 *   1  `build all` with no ROM fails and writes nothing (before and after `init`)
 *   2  a neutral ROM (make-rom.mjs) goes into itch-io-kit/game/
 *   3  `build all`, `build check`, `itch verify` and `electron test` all pass
 *   4  nothing in dist/, inside the zips included, still holds a `<placeholder>` marker or the fixture example's own text
 *   5  an unrelated file in dist/ is not listed, moved or released
 *   6  `init` in an empty folder and in a folder with a game/ and a dist script leaves everything pre-existing as it was
 *
 * Writes only under scratchDir(SDK_ROOT, 'stranger'); the run folder moves to stranger/safe-to-delete/ when every step passed
 * (it stays in place when one failed, so you can look). Under 3 GB free on the data volume it stops before it starts.
 * Test of the test: break one of the six (the mutations are listed in docs/testing.md) and the matching step goes red.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fixtureKit } from '../lib/fixture-kit.mjs';
import { PLACEHOLDER } from '../../shell/placeholder.mjs';
import { makeRom } from '../fixtures/console/make-rom.mjs';
import { diskGate, freeBytes, makeRun, packSdk, packKit, installKit, cli, snapshot, walkFiles, zipEntries, zipRead, moveAsideRun, WARN_FREE_BYTES } from './lib/stranger-env.mjs';

const STEP_MS = 20 * 60 * 1000;
const started = Date.now();
const freeAtStart = diskGate();
if (freeAtStart < WARN_FREE_BYTES) console.warn(`stranger: only ${(freeAtStart / 1024 ** 3).toFixed(1)} GB free; under 5 GB, clear the safe-to-delete folder after the run`);
const kit = await fixtureKit();
const run = makeRun();
const P = (...p) => path.join(run.project, ...p);
const GAME = P('itch-io-kit/game');
const DIST = P('itch-io-kit/dist');
let failed = false;
const marks = [];
const mark = (label) => marks.push(`${label}: ${((Date.now() - started) / 1000).toFixed(0)}s, ${((freeAtStart - freeBytes()) / 1024 ** 2).toFixed(0)} MB of disk used so far`);
const step = (name, fn) => test(name, { timeout: STEP_MS }, async (t) => { try { await fn(t); mark(name.split(':')[0]); } catch (e) { failed = true; throw e; } });

before(() => {
  installKit(run, packKit(run, packSdk(run)));
  mark('setup (pack + install)');
});

after(() => {
  const mb = (n) => `${(n / 1024 ** 2).toFixed(0)} MB`;
  console.log(`\nstranger cost: ${((Date.now() - started) / 1000).toFixed(0)} s, ${mb(freeAtStart - freeBytes())} of disk used (free ${(freeAtStart / 1024 ** 3).toFixed(1)} GB before, ${(freeBytes() / 1024 ** 3).toFixed(1)} GB after)\n  ${marks.join('\n  ')}`);
  if (failed) console.log(`stranger: a step failed, the run folder stays for a look: ${run.base}`);
  else console.log(`stranger: every step passed; run folder moved to ${moveAsideRun(run)}`);
});

// ---- 1: no ROM, nothing written
step('1: `build all` with no ROM fails and writes nothing, before and after `init`', () => {
  const before0 = snapshot(run.project);
  const r = cli(run, ['build', 'all']);
  assert.notEqual(r.status, 0, `build all passed with no ROM:\n${r.out}`);
  assert.deepEqual([...snapshot(run.project)], [...before0], 'build all with no ROM wrote something');
  assert.ok(!fs.existsSync(P('tmp')) && !fs.existsSync(DIST), 'no tmp/ and no dist/ after a refused build');
  const init = cli(run, ['init']);
  assert.equal(init.status, 0, init.out);
  assert.ok(fs.existsSync(P('itch-io-kit.cfg')) && fs.existsSync(GAME), 'init wrote the cfg and the game folder');
  const pkg = JSON.parse(fs.readFileSync(P('package.json'), 'utf8'));
  assert.equal(pkg.scripts, undefined, 'init (no --with-scripts) leaves package.json alone');
  const after1 = snapshot(run.project);
  const r2 = cli(run, ['build', 'all']);
  assert.notEqual(r2.status, 0, `build all passed with an empty game folder:\n${r2.out}`);
  assert.match(r2.out, /ROM|\.fix/i, 'the refusal says a ROM is missing');
  assert.deepEqual([...snapshot(run.project)], [...after1], 'build all with an empty game folder wrote something');
});

// ---- 2: a neutral ROM, an unrelated file in dist/
step('2: a neutral ROM goes in; an unrelated file sits in dist/', () => {
  fs.writeFileSync(path.join(GAME, 'game.fix'), makeRom({ cart: 1, seed: 3 }));
  // the one thing a stranger has to name: the starter's title is a <placeholder>, and an app cannot be called that (the rest may stay unset: M4)
  // edited by hand here; the `config set` route over the same file is its own test below
  const cfg = JSON.parse(fs.readFileSync(P('itch-io-kit.cfg'), 'utf8'));
  cfg.title = 'Stranger Game';
  fs.writeFileSync(P('itch-io-kit.cfg'), `${JSON.stringify(cfg, null, 2)}\n`);
  // the listing's embed table is the developer's to fill (`itch verify` check 4 reads it): 3x the console's picture, the size the verifier itself suggests
  const listing = path.join(GAME, 'itch-listing.md');
  fs.writeFileSync(listing, fs.readFileSync(listing, 'utf8').replace('Width <W> px × Height <H> px', `Width ${kit.display.width * 3} px × Height ${kit.display.height * 3} px`));
  // the starter about and privacy texts are the developer's to write; the doctor warns until they are (text-placeholders)
  fs.writeFileSync(path.join(GAME, 'about.md'), 'Stranger Game is a small test cartridge.\n');
  fs.writeFileSync(path.join(GAME, 'privacy-policy.txt'), 'Stranger Game collects nothing. Questions: ask the person who gave you the game.\n');
  fs.mkdirSync(path.join(DIST, 'extras'), { recursive: true });
  fs.writeFileSync(path.join(DIST, 'trailer.mp4'), 'not a real trailer, a stranger\'s own file\n');
  fs.writeFileSync(path.join(DIST, 'extras/notes.txt'), 'my own notes\n');
});

// ---- 3: the four commands pass
let buildDir = null;   // the log folder `build all` printed (under os.tmpdir(): the scratch root is shared, so no "newest folder" guess)
step('3a: `build all` passes', () => {
  const r = cli(run, ['build', 'all'], { timeout: STEP_MS });
  assert.equal(r.status, 0, r.out.slice(-4000));
  buildDir = /^log and pointer: (.+?)[\\/]? \(build\.log, build\.json\)$/m.exec(r.out)?.[1] ?? null;
  assert.ok(buildDir && fs.existsSync(path.join(buildDir, 'build.json')), `build all names its log folder (${buildDir})`);
  assert.ok(!fs.existsSync(P('tmp')), 'build all wrote nothing into the project tmp/');
  for (const f of ['single-file', 'itch-io', 'electron']) assert.ok(fs.existsSync(path.join(DIST, f)), `dist/${f} exists`);
});
step('3b: `build check` passes', () => { const r = cli(run, ['build', 'check']); assert.equal(r.status, 0, r.out); });
step('3c: `itch verify` passes', () => { const r = cli(run, ['itch', 'verify'], { timeout: STEP_MS }); assert.equal(r.status, 0, r.out.slice(-4000)); });
step('3d: `electron test` passes', () => { const r = cli(run, ['electron', 'test'], { timeout: STEP_MS }); assert.equal(r.status, 0, r.out.slice(-4000)); });

// ---- 4: no leftover placeholder, no sentinel
// what the fixture example carries that a stranger's project must never show (its title, slug, e-mail and copyright)
const SENTINELS = ['Fixture Demo', 'fixture-demo', 'fixture@example.com', 'Fixture Maker'];
// A `<marker>` is looked for in the files a reader reads (text, licences, READMEs, the listing's neighbours), in every zip entry of that kind.
// Not looked at: itch-io/itch-page.md (the developer's own page draft, placeholders by design: "what the kit cannot know stays a <placeholder>"),
// and Electron's LICENSES.chromium.html (Chromium's file, an HTML comment in it matches). A built page is HTML (`<!doctype html>` matches the marker
// rule), so for a .html file the embedded config block is scanned, unescaped (the build leaves unset and placeholder metadata out of it);
// app.asar is binary, not text a marker is searched in. The sentinels are looked for in everything.
const TEXT = /\.(md|txt|json|svg|xml|yml|yaml|cfg)$|(^|\/)(LICENSE|NOTICE|README)[^/]*$/i;
const NOT_READ = /(^|\/)(itch-page\.md|LICENSES\.chromium\.html)$/;
const MAX_ENTRY = 8 * 1024 ** 2;   // an Electron framework binary is not text a marker can hide in

step('4: nothing in dist/, zips included, holds a `<placeholder>` marker or the fixture example\'s own text', () => {
  const hits = [];
  const look = (where, buf) => {
    const text = buf.toString('latin1');
    for (const s of SENTINELS) if (text.includes(s)) hits.push(`${where}: sentinel ${JSON.stringify(s)}`);
    if (TEXT.test(where) && !NOT_READ.test(where)) { const m = text.match(PLACEHOLDER); if (m) hits.push(`${where}: placeholder ${m[0]}`); }
    if (/\.html$/i.test(where) && !NOT_READ.test(where)) {
      const block = text.match(/id="console-kit-config">(.*?)<\/script>/s);
      if (block) { configs++; const m = block[1].replaceAll('\\u003c', '<').match(PLACEHOLDER); if (m) hits.push(`${where}: placeholder ${m[0]} in the embedded config`); }
    }
  };
  let scanned = 0;
  let texts = 0;
  let configs = 0;
  const zips = [];
  for (const rel of walkFiles(DIST)) {
    if (rel === 'trailer.mp4' || rel.startsWith('extras/')) continue;   // the stranger's own files
    const file = path.join(DIST, rel);
    if (rel.endsWith('.zip')) {
      zips.push(rel);
      for (const e of zipEntries(file)) {
        const buf = zipRead(file, e);
        if (buf.length <= MAX_ENTRY) { look(`${rel}!${e}`, buf); scanned++; if (TEXT.test(e)) texts++; }
      }
    } else if (fs.statSync(file).size <= MAX_ENTRY) { look(rel, fs.readFileSync(file)); scanned++; if (TEXT.test(rel)) texts++; }
  }
  assert.ok(zips.length >= 3, `an itch zip, a ROM zip and a desktop zip were searched (${zips})`);
  const romZip = zips.find((z) => /^rom\/[^/]+-rom\.zip$/.test(z));
  assert.ok(romZip, `the ROM zip is in dist/rom/ and was searched (${zips})`);
  const romEntries = zipEntries(path.join(DIST, romZip));
  assert.ok(romEntries.includes('HOW-TO-RUN.txt') && romEntries.includes('licenses/NOTICE.console-kit.txt'), `the ROM zip holds the how-to-run note and the SDK notice under licenses/ (${romEntries})`);
  for (const z of zips.filter((x) => !x.startsWith('electron/'))) assert.ok(!zipEntries(path.join(DIST, z)).some((e) => /^(LICENSE|NOTICE|OFL)[^/]*$/i.test(e)), `${z}: no licence file loose in the root`);
  assert.ok(configs >= 2, `the embedded config of the single file and of the itch page were searched (${configs})`);
  assert.ok(scanned > 20 && texts > 10, `looked at ${scanned} files and ${texts} texts (a search that read nothing proves nothing)`);
  assert.deepEqual(hits, []);
  console.log(`stranger 4: ${scanned} files and zip entries (${texts} texts) in ${zips.length} zips searched for ${SENTINELS.length} sentinels and any <placeholder>`);
});

// ---- 5: an unrelated file in dist/ is left alone
step('5: an unrelated file in dist/ is not listed, moved or released', () => {
  const listed = fs.readFileSync(path.join(buildDir, 'build.json'), 'utf8');
  assert.ok(listed.includes('.zip'), 'the build record lists the build\'s own outputs');
  assert.ok(listed.includes('rom/') && listed.includes('-rom.zip'), 'the build record lists the ROM zip (M5: a kit-made output)');
  assert.ok(!listed.includes('trailer.mp4') && !listed.includes('notes.txt'), 'the build record does not list the stranger\'s files');
  const own = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
  assert.equal(own('trailer.mp4'), 'not a real trailer, a stranger\'s own file\n', 'trailer.mp4 untouched');
  assert.equal(own('extras/notes.txt'), 'my own notes\n', 'extras/notes.txt untouched');
  const rel = cli(run, ['release', 'snapshot']);
  assert.equal(rel.status, 0, rel.out);
  const releases = P('itch-io-kit/releases');
  const versions = fs.readdirSync(releases);
  assert.equal(versions.length, 1, `one release folder: ${versions}`);
  const files = walkFiles(path.join(releases, versions[0]));
  assert.ok(files.some((f) => f.endsWith('.zip')) && files.includes('MANIFEST.txt'), 'the release holds the build and a manifest');
  assert.ok(files.some((f) => /^rom\/[^/]+-rom\.zip$/.test(f)), `the release copies the ROM zip, a kit-made output (${files})`);
  assert.deepEqual(files.filter((f) => /trailer|notes/.test(f)), [], 'the release does not hold the stranger\'s files');
  assert.ok(!/trailer|notes/.test(fs.readFileSync(path.join(releases, versions[0], 'MANIFEST.txt'), 'utf8')), 'the manifest does not list them');
  assert.ok(fs.existsSync(path.join(DIST, 'trailer.mp4')) && fs.existsSync(path.join(DIST, 'extras/notes.txt')), 'both still in dist/ after the release');
});

// ---- 6: init changes nothing pre-existing
step('6a: `init` in an empty folder writes the starter and nothing else; a second run changes nothing', () => {
  const dir = path.join(run.base, 'empty-project');
  fs.mkdirSync(dir);
  const r = cli(run, ['--project', dir, 'init']);
  assert.equal(r.status, 0, r.out);
  const files = walkFiles(dir);
  assert.ok(files.includes('itch-io-kit.cfg') && files.some((f) => f.startsWith('itch-io-kit/game/')), `starter written: ${files}`);
  assert.ok(!files.includes('package.json'), 'no package.json was made');
  const snap = snapshot(dir);
  const again = cli(run, ['--project', dir, 'init']);
  assert.equal(again.status, 0, again.out);
  assert.deepEqual([...snapshot(dir)], [...snap], 'the second init changed something');
});

step('6b: `init` in a folder with a game/ and a dist script changes nothing that was there', () => {
  const dir = path.join(run.base, 'existing-project');
  const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const pkgText = `${JSON.stringify({ name: 'mine', version: '2.3.4', private: true, scripts: { dist: 'node dist/dist.mjs', test: 'echo mine' }, keywords: ['x'] }, null, 4)}\n`;
  put('package.json', pkgText);
  put('game/level1.bin', 'my game data\n');
  put('game/README.md', 'my own game readme\n');
  put('dist/dist.mjs', 'console.log("my own dist script");\n');
  put('src/main.c', 'int main(void){return 0;}\n');
  put('.gitignore', 'node_modules\nbuild/\n');
  const gitignore = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8');
  const before0 = snapshot(dir);
  for (const flags of [[], ['--with-scripts']]) {
    const r = cli(run, ['--project', dir, 'init', ...flags]);
    assert.equal(r.status, 0, r.out);
    const after0 = snapshot(dir);
    for (const [f, hash] of before0) {
      if (f === '.gitignore' || f === 'package.json') continue;
      assert.equal(after0.get(f), hash, `${f} was changed by init ${flags.join(' ')}`);
    }
    assert.ok(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8').startsWith(gitignore), '.gitignore only gained lines at the end');
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    if (flags.length === 0) assert.equal(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'), pkgText, 'package.json untouched without --with-scripts');
    assert.equal(pkg.scripts.dist, 'node dist/dist.mjs', 'the existing dist script is still there, unchanged');
    assert.equal(pkg.scripts.test, 'echo mine');
    assert.deepEqual([pkg.name, pkg.version, pkg.keywords], ['mine', '2.3.4', ['x']]);
    assert.deepEqual(walkFiles(path.join(dir, 'game')), ['README.md', 'level1.bin'], 'nothing was added to the existing game/ (the starter lives in itch-io-kit/)');
  }
});

// ---- `config set` on the file `init` wrote (found by this suite, 2026-12-16, fixed in r1)
test('`config set` works on the itch-io-kit.cfg that `init` wrote, and leaves its _comment', () => {
  const dir = path.join(run.base, 'config-set-project');
  fs.mkdirSync(dir);
  assert.equal(cli(run, ['--project', dir, 'init']).status, 0);
  const r = cli(run, ['--project', dir, 'config', 'set', 'title=Stranger Game']);
  assert.equal(r.status, 0, r.out);
  const written = JSON.parse(fs.readFileSync(path.join(dir, 'itch-io-kit.cfg'), 'utf8'));
  assert.equal(written.title, 'Stranger Game');
  assert.ok(written._comment, 'init\'s _comment is still there');
});
