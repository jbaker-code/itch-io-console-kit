/**
 * init-sample.test.mjs — `<command> init` (M10), `<command> sample` (M8) and the cleaned starter listing (N5), through the Fixture Pocket kit's own bin.
 *
 *   - init in an empty project: itch-io-kit.cfg, the itch-io-kit/ skeleton, .gitignore lines, no package.json, the ROM-missing note and the verb list; the cfg parses
 *   - init is safe: a second run changes nothing and says so, --dry-run writes nothing, an existing file (about, privacy under another name, icon) is never touched,
 *     the old build-config.json blocks the cfg, --with-scripts adds scripts without overwriting one and without touching a package.json it cannot read
 *   - sample builds the kit's example/ into <kit>/sample/dist/ and nothing into a project; an empty game folder does not silently build the example; run from a project it refuses
 *   - the starter listing carries none of the author's habits, the right npx command, no private convention paths and no pre-answered AI question
 * Everything runs in scratch folders under os.tmpdir(). Run: node --test src/tests/unit/init-sample.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchDir } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { findPlaceholders } from '../../build/doctor.mjs';
import { INIT_SCRIPTS } from '../../build/init.mjs';

const copy = await copyFixtureKit();
after(() => copy.cleanup());
const BIN = path.join(copy.dir, 'bin/fixture-itch');
const BASE = fs.mkdtempSync(path.join(scratchDir(SDK_ROOT, 'init-sample'), 'run-'));
after(() => { if (fs.realpathSync(BASE).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(BASE, { recursive: true, force: true }); });
let n = 0;
const project = (files = {}) => {
  const dir = path.join(BASE, `p${++n}`);
  fs.mkdirSync(dir, { recursive: true });
  for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
  return dir;
};
const fx = (proj, ...args) => spawnSync(process.execPath, [BIN, '--project', proj, ...args], { cwd: proj, encoding: 'utf8' });
// every file under dir with its bytes, to compare two states
function snapshot(dir, rel = '') {
  const out = {};
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) Object.assign(out, snapshot(dir, p), { [`${p}/`]: '' }); else out[p] = fs.readFileSync(path.join(dir, p)).toString('base64');
  }
  return out;
}

test('init in an empty project writes the cfg, the skeleton and .gitignore lines, leaves package.json alone, and says what is next', () => {
  const proj = project();
  const r = fx(proj, 'init');
  assert.equal(r.status, 0, r.stderr);
  for (const f of ['itch-io-kit.cfg', 'itch-io-kit/game/README.md', 'itch-io-kit/game/about.md', 'itch-io-kit/game/privacy-policy.txt', 'itch-io-kit/game/itch-listing.md', 'itch-io-kit/game/icon.svg', '.gitignore']) {
    assert.ok(fs.existsSync(path.join(proj, f)), `${f} was written`);
  }
  assert.equal(fs.existsSync(path.join(proj, 'package.json')), false, 'package.json is not created or edited by default');
  assert.match(fs.readFileSync(path.join(proj, '.gitignore'), 'utf8'), /itch-io-kit\/dist\/electron\/\nitch-io-kit\/releases\/\*\*\/electron\/\ntmp\//);
  assert.match(fs.readFileSync(path.join(proj, 'itch-io-kit/game/README.md'), 'utf8'), /ROM \(\.fix\) in this folder/);
  assert.match(r.stdout, /The ROM is missing: put your \.fix file in itch-io-kit\/game\//);
  assert.match(r.stdout, /npx fixture-itch doctor/);
  assert.match(r.stdout, /npx fixture-itch build all/);
  assert.match(r.stdout, /package\.json was not touched/);
  // the cfg is read by the resolver: config get answers from it, and the comment key does not break validation
  assert.equal(JSON.parse(fs.readFileSync(path.join(proj, 'itch-io-kit.cfg'), 'utf8'))._comment.includes('Fill in: title'), true);
  const g = fx(proj, 'config', 'get', 'version');
  assert.equal(g.status, 0, g.stderr);
  assert.match(g.stdout, /^\d+\.\d+\.\d+\n$/, 'config get reads the new cfg');
  // the kit's own starters and icon are what was written (kit.init), not the SDK's neutral fallback
  assert.match(fs.readFileSync(path.join(proj, 'itch-io-kit/game/about.md'), 'utf8'), /is a Fixture Pocket game/);
  assert.deepEqual(fs.readFileSync(path.join(proj, 'itch-io-kit/game/icon.svg')), fs.readFileSync(path.join(copy.dir, 'example/icon.svg')));
  // the starter texts leave <placeholders> for the author (the doctor warns while they are there)
  assert.ok(findPlaceholders(fs.readFileSync(path.join(proj, 'itch-io-kit/game/about.md'), 'utf8')).length > 0);
});

test('init a second time changes nothing and says it skipped; an existing file of any accepted name is never touched', () => {
  const proj = project({ 'itch-io-kit/game/privacy-policy.md': 'my policy\n', 'itch-io-kit/game/icon.png': 'not really a png', '.gitignore': 'node_modules/' });
  const first = fx(proj, 'init');
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /skipped\s+itch-io-kit\/game\/privacy-policy\.md \(already exists\)/);
  assert.equal(fs.existsSync(path.join(proj, 'itch-io-kit/game/privacy-policy.txt')), false, 'a privacy policy under the other accepted name counts');
  assert.equal(fs.existsSync(path.join(proj, 'itch-io-kit/game/icon.svg')), false, 'an icon.png counts');
  assert.equal(fs.readFileSync(path.join(proj, 'itch-io-kit/game/privacy-policy.md'), 'utf8'), 'my policy\n');
  assert.equal(fs.readFileSync(path.join(proj, '.gitignore'), 'utf8').startsWith('node_modules/\n'), true, 'lines are appended after the existing ones, a missing final newline is supplied');
  const before = snapshot(proj);
  const second = fx(proj, 'init');
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(snapshot(proj), before, 'the second run wrote nothing');
  assert.match(second.stdout, /Everything was already in place; nothing changed\./);
  assert.doesNotMatch(second.stdout, /\bwrote\b/);
});

test('init --dry-run lists what it would do and writes nothing', () => {
  const proj = project();
  const r = fx(proj, 'init', '--dry-run', '--with-scripts');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /would write\s+itch-io-kit\.cfg/);
  assert.match(r.stdout, /would write\s+package\.json \(dist, dist:itch/);
  assert.deepEqual(fs.readdirSync(proj), [], 'the project folder is still empty');
});

test('the old build-config.json blocks writing itch-io-kit.cfg (both files would fail the build); the rest is still scaffolded', () => {
  const proj = project({ 'build-config.json': '{"title":"Old"}\n' });
  const r = fx(proj, 'init');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.existsSync(path.join(proj, 'itch-io-kit.cfg')), false);
  assert.match(r.stdout, /skipped\s+itch-io-kit\.cfg \(build-config\.json is the old settings file/);
  assert.ok(fs.existsSync(path.join(proj, 'itch-io-kit/game/about.md')));
});

test('a build-config.json in the game folder (new or old layout) also blocks the cfg, so the next config get does not fail with "both exist"', () => {
  for (const where of ['itch-io-kit/game', 'game']) {
    const proj = project({ [`${where}/build-config.json`]: '{"title":"Old"}\n' });
    const r = fx(proj, 'init');
    assert.equal(r.status, 0, r.stderr);
    assert.equal(fs.existsSync(path.join(proj, 'itch-io-kit.cfg')), false, where);
    assert.match(r.stdout, new RegExp(`skipped\\s+itch-io-kit\\.cfg \\(${where}/build-config\\.json is the old settings file`));
    if (where === 'itch-io-kit/game') {
      const g = fx(proj, 'config', 'get', 'title');
      assert.equal(g.status, 0, g.stderr);
      assert.match(g.stdout, /Old/);
    }
  }
});

test('the starter cfg and listing show a <Product Name> placeholder, never the word null', () => {
  const proj = project();
  assert.equal(fx(proj, 'init').status, 0);
  const listing = fs.readFileSync(path.join(proj, 'itch-io-kit/game/itch-listing.md'), 'utf8');
  assert.doesNotMatch(listing, /\bnull\b/);
  assert.match(listing, /<Product Name>/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(proj, 'itch-io-kit.cfg'), 'utf8')).title, '<Product Name>');
});

test('--with-scripts creates package.json when there is none, adds the eight scripts to an existing one and keeps a script that is already there', () => {
  const fresh = project();
  assert.equal(fx(fresh, 'init', '--with-scripts').status, 0);
  const created = JSON.parse(fs.readFileSync(path.join(fresh, 'package.json'), 'utf8'));
  assert.deepEqual(created.scripts, INIT_SCRIPTS('fixture-itch'));
  assert.equal(Object.keys(created.scripts).length, 8);
  assert.equal(created.scripts['dist:mac'], 'fixture-itch build electron --os mac');

  const original = { name: 'mine', version: '1.2.3', scripts: { dist: 'my own build', test: 'echo hi' }, dependencies: { x: '^1.0.0' } };
  const proj = project({ 'package.json': `${JSON.stringify(original, null, 4)}\n` });
  const r = fx(proj, 'init', '--with-scripts');
  assert.equal(r.status, 0, r.stderr);
  const pkg = JSON.parse(fs.readFileSync(path.join(proj, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.dist, 'my own build', 'an existing script is never overwritten');
  assert.equal(pkg.scripts.test, 'echo hi');
  assert.equal(pkg.scripts['dist:itch'], 'fixture-itch build itch');
  assert.deepEqual({ ...pkg, scripts: null }, { ...original, scripts: null }, 'every other field is as it was');
  assert.match(r.stdout, /kept the existing dist/);
  assert.match(fs.readFileSync(path.join(proj, 'package.json'), 'utf8'), /\n {4}"name"/, 'the file keeps its 4-space indent');
  const again = snapshot(proj);
  fx(proj, 'init', '--with-scripts');
  assert.deepEqual(snapshot(proj), again, 'a second run with --with-scripts changes nothing');

  // without the flag an existing package.json is never read or written
  const plain = project({ 'package.json': '{ not json' });
  const p = fx(plain, 'init');
  assert.equal(p.status, 0, p.stderr);
  assert.equal(fs.readFileSync(path.join(plain, 'package.json'), 'utf8'), '{ not json');
  // with the flag a package.json that cannot be parsed stops init before it writes anything
  const bad = fx(plain, 'init', '--with-scripts');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /package\.json is not valid JSON/);
});

test('a kit with no `init` field gets the SDK\'s neutral starters and the cartridge icon', async () => {
  const { planInit } = await import('../../build/init.mjs');
  const { resolvePaths } = await import('../../build/kit-config.mjs');
  const { FALLBACK_ICON } = await import('../../build/layout.mjs');
  const proj = project();
  const kit = { ...copy.kit, init: undefined };
  const plan = planInit({ kit, command: 'fixture-itch', projectRoot: proj, paths: resolvePaths({ projectRoot: proj }) });
  const by = (k) => plan.actions.find((a) => a.kind === k);
  assert.match(by('about').content, /^<Product Name> is </);
  assert.equal(by('icon').copyFrom, FALLBACK_ICON);
  assert.deepEqual(fs.readdirSync(proj), [], 'planning wrote nothing');
});

test('init takes no install hook: the kit and the SDK package.json have no install-time script that runs it', () => {
  for (const f of [path.join(copy.dir, 'package.json'), path.join(SDK_ROOT, 'package.json')]) {
    const scripts = JSON.parse(fs.readFileSync(f, 'utf8')).scripts ?? {};
    for (const hook of ['preinstall', 'install', 'postinstall', 'prepare']) assert.equal(scripts[hook], undefined, `${f} has no ${hook}`);
  }
  const bad = fx(project(), 'init', '--bogus');
  assert.equal(bad.status, 2);
});

test('the starter listing init writes is clean: no author habits, the kit\'s own npx command, no private paths, no pre-answered AI question', () => {
  const proj = project();
  assert.equal(fx(proj, 'init').status, 0);
  const text = fs.readFileSync(path.join(proj, 'itch-io-kit/game/itch-listing.md'), 'utf8');
  assert.doesNotMatch(text, /Mine usually|I'd hand to anyone|build:itch|npm run|jason|conventions\/|itch-io\.md/i);
  assert.match(text, /`npx fixture-itch itch listing`/, 'the command is the kit\'s real one');
  assert.doesNotMatch(text, /<command>/, 'the command placeholder was filled');
  assert.doesNotMatch(text, /\*\*Yes/, 'the AI-disclosure question is not answered for the author');
  assert.match(text, /## AI generation disclosure\n\n\*\*<Yes \| No>\*\*/);
  assert.doesNotMatch(text, /privacy-policy\.txt/, 'the zip row does not promise a privacy file the game may not have');
  assert.match(text, /your privacy policy if the game folder has one/);
  // itch listing --init (the older route) writes the same clean text
  const dir = project({ 'game.fix': fs.readFileSync(path.join(copy.dir, 'example/game.fix'), 'utf8') });
  const r = fx(dir, 'itch', 'listing', '--init', '--game', dir);
  assert.equal(r.status, 0, r.stderr);
  const t2 = fs.readFileSync(path.join(dir, 'itch-listing.md'), 'utf8');
  assert.doesNotMatch(t2, /Mine usually|build:itch|\*\*Yes/);
  assert.match(t2, /npx fixture-itch itch listing/);
  // and the doctor's privacy hint is a plain instruction, not a path into private notes
  const d = fx(project({ 'itch-io-kit/game/game.fix': fs.readFileSync(path.join(copy.dir, 'example/game.fix'), 'utf8') }), 'doctor');
  assert.doesNotMatch(d.stdout, /conventions\/build-and-ship/);
  assert.match(d.stdout, /fixture-itch init writes a starter privacy-policy\.txt/);
});

test('sample builds the kit\'s example/ into <kit>/sample/dist/, never into a project; an empty game folder does not silently build it', () => {
  const dist = path.join(copy.dir, 'sample/dist');
  assert.equal(fs.existsSync(dist), false);
  const r = spawnSync(process.execPath, [BIN, 'sample'], { cwd: copy.dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(fs.readdirSync(path.join(dist, 'single-file')).some((f) => f.endsWith('.html')), 'the single file is in sample/dist/single-file');
  assert.ok(fs.readdirSync(path.join(dist, 'itch-io')).some((f) => f.endsWith('-html5.zip')), 'the itch zip is in sample/dist/itch-io');
  assert.equal(fs.existsSync(path.join(copy.dir, 'itch-io-kit/dist')), false, 'the kit\'s own default dist was not written');

  // a consumer project: sample refuses and writes nothing
  const proj = project();
  const refused = fx(proj, 'sample');
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /not a command for your project/);
  assert.deepEqual(fs.readdirSync(proj), []);

  // an empty game folder in a project: the build says there is no ROM, builds nothing, and does not reach for example/
  assert.equal(fx(proj, 'init').status, 0);
  const b = fx(proj, 'build', 'single');
  assert.notEqual(b.status, 0);
  assert.match(b.stdout + b.stderr, /no \.fix file|no ROM/i);
  assert.equal(fs.existsSync(path.join(proj, 'itch-io-kit/dist')), false, 'nothing was built');
});

test('sample takes no arguments in the kit\'s own folder', () => {
  const r = spawnSync(process.execPath, [BIN, 'sample', 'extra'], { cwd: copy.dir, encoding: 'utf8' });
  assert.equal(r.status, 2);
});
