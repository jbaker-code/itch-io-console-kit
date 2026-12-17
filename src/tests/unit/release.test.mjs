// release.mjs, version-check.mjs and the `release snapshot` / `config sync-version` verbs, on a FAKE project root under
// os.tmpdir()/itch-io-console-kit/t3-04/ holding a small fixture dist/ (one stale desktop zip in the stale case).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { configFor } from '../../build/config.mjs';
import { copyFixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { checkVersions, configVersionIn } from '../../build/version-check.mjs';
import { planSnapshot, writeSnapshot, ReleaseError } from '../../build/release.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const project = await copyFixtureKit();           // the fixture bin and kit, in a scratch copy; the fake dist/ roots are separate folders
const kit = project.kit;
const ROOT = project.dir;
const CLI = path.join(ROOT, 'bin/fixture-itch');
after(() => project.cleanup());
const BASE = path.join(scratchRoot(SDK_ROOT), 't3-04');
const { config } = configFor(kit).loadConfig(path.join(ROOT, 'example'), { harnessRoot: ROOT });   // slug fixture-demo, version 1.0.0

function fake() {
  fs.mkdirSync(BASE, { recursive: true });
  const dir = fs.mkdtempSync(path.join(BASE, `release-${process.pid}-`));
  return { root: dir, done: () => { if (dir.startsWith(BASE + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); } };
}
const write = (root, rel, data) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); return f; };
const page = (version) => `<html><script type="application/json" id="console-kit-config">${JSON.stringify({ title: 'T', version })}</script></html>`;

// a desktop zip whose app.asar holds package.json at `version`
async function desktopZip(root, name, version) {
  const asar = await import('@electron/asar');
  const stage = fs.mkdtempSync(path.join(BASE, 'asar-'));
  try {
    fs.mkdirSync(path.join(stage, 'src'));
    fs.writeFileSync(path.join(stage, 'src', 'package.json'), JSON.stringify({ name: 'x', version }));
    fs.mkdirSync(path.join(stage, 'top', 'resources'), { recursive: true });
    await asar.createPackage(path.join(stage, 'src'), path.join(stage, 'top', 'resources', 'app.asar'));
    const zip = path.join(root, 'itch-io-kit/dist/electron', name);
    fs.mkdirSync(path.dirname(zip), { recursive: true });
    const r = spawnSync('zip', ['-q', '-r', zip, 'top'], { cwd: stage });
    assert.equal(r.status, 0);
  } finally { if (stage.startsWith(BASE + path.sep)) fs.rmSync(stage, { recursive: true, force: true }); }
}
function itchZip(root, name, version) {
  const stage = fs.mkdtempSync(path.join(BASE, 'itch-'));
  try {
    fs.writeFileSync(path.join(stage, 'index.html'), page(version));
    const zip = path.join(root, 'itch-io-kit/dist/itch-io', name);
    fs.mkdirSync(path.dirname(zip), { recursive: true });
    assert.equal(spawnSync('zip', ['-q', '-j', zip, path.join(stage, 'index.html')]).status, 0);
  } finally { if (stage.startsWith(BASE + path.sep)) fs.rmSync(stage, { recursive: true, force: true }); }
}
async function goodDist(root) {
  write(root, 'itch-io-kit/dist/single-file/fixture-demo.html', page('1.0.0'));
  itchZip(root, 'fixture-demo-html5.zip', '1.0.0');
  write(root, 'itch-io-kit/dist/itch-io/cover.png', 'png');
  await desktopZip(root, 'fixture-demo-1.0.0-mac-arm64.zip', '1.0.0');
  write(root, 'itch-io-kit/dist/electron/build/icon.png', 'icon');
}

test('configVersionIn reads the inline config, null when there is none', () => {
  assert.equal(configVersionIn(page('2.3.4')), '2.3.4');
  assert.equal(configVersionIn('<html></html>'), null);
});

test('checkVersions: all current artifacts pass', async () => {
  const f = fake();
  try {
    await goodDist(f.root);
    const r = await checkVersions({ root: f.root, config, kit });
    assert.equal(r.version, '1.0.0');
    assert.deepEqual(r.stale, []);
    assert.deepEqual(r.found.map((x) => x.artifact).sort(), ['itch-io-kit/dist/electron/fixture-demo-1.0.0-mac-arm64.zip', 'itch-io-kit/dist/itch-io/fixture-demo-html5.zip', 'itch-io-kit/dist/single-file/fixture-demo.html']);
  } finally { f.done(); }
});

test('checkVersions: one stale zip, a stale name, a stale page and a stale asar are each named; nothing is written', async () => {
  const f = fake();
  try {
    await goodDist(f.root);
    write(f.root, 'itch-io-kit/dist/single-file/fixture-demo.html', page('0.9.0'));
    await desktopZip(f.root, 'fixture-demo-0.9.0-mac-x64.zip', '0.9.0');           // old name
    await desktopZip(f.root, 'fixture-demo-1.0.0-win-x64.zip', '0.9.0');           // right name, old app inside
    const before = fs.readdirSync(path.join(f.root, 'itch-io-kit/dist/electron')).sort();
    const r = await checkVersions({ root: f.root, config, kit });
    assert.deepEqual(r.stale.sort(), ['itch-io-kit/dist/electron/fixture-demo-0.9.0-mac-x64.zip', 'itch-io-kit/dist/electron/fixture-demo-1.0.0-win-x64.zip', 'itch-io-kit/dist/single-file/fixture-demo.html']);
    assert.deepEqual(fs.readdirSync(path.join(f.root, 'itch-io-kit/dist/electron')).sort(), before);
  } finally { f.done(); }
});

test('config sync-version CLI: exit 1 naming the stale artifact, exit 0 when all match, exit 1 with nothing built', async () => {
  const f = fake();
  try {
    const run = () => spawnSync(process.execPath, [CLI, 'config', 'sync-version', '--game', 'example', '--root', f.root], { encoding: 'utf8', cwd: ROOT });
    assert.equal(run().status, 1);
    assert.match(run().stderr, /no built artifact/);
    await goodDist(f.root);
    const ok = run();
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /all 3 built artifacts are version 1\.0\.0/);
    write(f.root, 'itch-io-kit/dist/single-file/fixture-demo.html', page('0.9.0'));
    const bad = run();
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /1 stale artifact.*dist\/single-file\/fixture-demo\.html/);
    assert.match(bad.stdout, /STALE itch-io-kit\/dist\/single-file\/fixture-demo\.html: 0\.9\.0/);
  } finally { f.done(); }
});

test('release snapshot: copies dist/ (not the icon sizes) into releases/<version>/ with a manifest of size and sha256; the second run refuses', async () => {
  const f = fake();
  try {
    await goodDist(f.root);
    const run = () => spawnSync(process.execPath, [CLI, 'release', 'snapshot', '--game', 'example', '--root', f.root], { encoding: 'utf8', cwd: ROOT });
    const first = run();
    assert.equal(first.status, 0, first.stderr);
    const dir = path.join(f.root, 'itch-io-kit/releases/1.0.0');
    assert.deepEqual(fs.readdirSync(dir).sort(), ['MANIFEST.txt', 'electron', 'itch-io', 'single-file']);
    assert.equal(fs.existsSync(path.join(dir, 'electron/build')), false);
    const manifest = fs.readFileSync(path.join(dir, 'MANIFEST.txt'), 'utf8');
    const lines = manifest.split('\n').filter((l) => /^[0-9a-f]{64}  \d+  /.test(l));
    assert.equal(lines.length, 4);
    const html = fs.readFileSync(path.join(dir, 'single-file/fixture-demo.html'));
    assert.ok(lines.includes(`${(await import('node:crypto')).createHash('sha256').update(html).digest('hex')}  ${html.length}  single-file/fixture-demo.html`));
    assert.equal(fs.existsSync(`${dir}.partial`), false);
    const second = run();
    assert.equal(second.status, 1);
    assert.match(second.stderr, /releases\/1\.0\.0 already exists/);
    assert.match(second.stderr, /bump the version in itch-io-kit\.cfg/);
    assert.equal(fs.readFileSync(path.join(dir, 'single-file/fixture-demo.html')).equals(html), true, 'the first release is untouched');
  } finally { f.done(); }
});

test('release snapshot refuses a stale build and an empty dist/, and writes nothing', async () => {
  const f = fake();
  try {
    const run = () => spawnSync(process.execPath, [CLI, 'release', 'snapshot', '--game', 'example', '--root', f.root], { encoding: 'utf8', cwd: ROOT });
    assert.match(run().stderr, /no built artifact|nothing to release/);
    await goodDist(f.root);
    write(f.root, 'itch-io-kit/dist/single-file/fixture-demo.html', page('0.9.0'));
    const r = run();
    assert.equal(r.status, 1);
    assert.match(r.stderr, /not version 1\.0\.0: itch-io-kit\/dist\/single-file/);
    assert.equal(fs.existsSync(path.join(f.root, 'itch-io-kit/releases')), false);
  } finally { f.done(); }
});

test('planSnapshot: dist/ holding another game as well: only this game\'s single file, itch zip and desktop zips go in, the page kit goes with it, the others are listed', () => {
  const f = fake();
  try {
    for (const rel of [
      'itch-io-kit/dist/single-file/fixture-demo.html', 'itch-io-kit/dist/single-file/night-lamp.html',
      'itch-io-kit/dist/itch-io/fixture-demo-html5.zip', 'itch-io-kit/dist/itch-io/night-lamp-html5.zip', 'itch-io-kit/dist/itch-io/cover.png', 'itch-io-kit/dist/itch-io/itch-page.md',
      'itch-io-kit/dist/electron/fixture-demo-1.0.0-mac-arm64.zip', 'itch-io-kit/dist/electron/fixture-demo-1.0.0-win-x64.zip', 'itch-io-kit/dist/electron/night-lamp-0.2.0-mac-arm64.zip',
      'itch-io-kit/dist/electron/build/icon.png',
    ]) write(f.root, rel, 'x');
    const plan = planSnapshot({ root: f.root, config, kit });
    assert.deepEqual(plan.files.map((x) => x.rel), [
      'electron/fixture-demo-1.0.0-mac-arm64.zip', 'electron/fixture-demo-1.0.0-win-x64.zip',
      'itch-io/cover.png', 'itch-io/fixture-demo-html5.zip', 'itch-io/itch-page.md', 'single-file/fixture-demo.html',
    ]);
    assert.deepEqual(plan.otherGames, ['electron/night-lamp-0.2.0-mac-arm64.zip', 'itch-io/night-lamp-html5.zip', 'single-file/night-lamp.html']);
  } finally { f.done(); }
});

test('planSnapshot: the page kit is the images itch images writes for this slug; another game\'s screenshots and, with no itch-listing.md, a stale itch-page.md are left out', () => {
  const f = fake();
  try {
    for (const rel of ['itch-io-kit/dist/single-file/night-lamp.html', 'itch-io-kit/dist/itch-io/night-lamp-html5.zip', 'itch-io-kit/dist/itch-io/cover.png', 'itch-io-kit/dist/itch-io/favicon-512.png', 'itch-io-kit/dist/itch-io/promo-social-1200x630.png',
      'itch-io-kit/dist/itch-io/screenshot-1-start.png', 'itch-io-kit/dist/itch-io/screenshot-2-play.png', 'itch-io-kit/dist/itch-io/screenshot-3-later.png',
      'itch-io-kit/dist/itch-io/screenshot-2-fun-board-mid-play.png', 'itch-io-kit/dist/itch-io/screenshot-3-ripple-board.png', 'itch-io-kit/dist/itch-io/itch-page.md']) write(f.root, rel, 'x');
    const mine = { ...config, slug: 'night-lamp', title: 'Night Lamp', version: '0.2.0' };
    const noListing = planSnapshot({ root: f.root, config: mine, kit, hasListing: false });
    assert.deepEqual(noListing.files.map((x) => x.rel), ['itch-io/cover.png', 'itch-io/favicon-512.png', 'itch-io/night-lamp-html5.zip', 'itch-io/promo-social-1200x630.png', 'itch-io/screenshot-1-start.png', 'itch-io/screenshot-2-play.png', 'itch-io/screenshot-3-later.png', 'single-file/night-lamp.html']);
    assert.deepEqual(noListing.otherGames, ['itch-io/itch-page.md', 'itch-io/screenshot-2-fun-board-mid-play.png', 'itch-io/screenshot-3-ripple-board.png']);
    const withListing = planSnapshot({ root: f.root, config: mine, kit, hasListing: true });
    assert.ok(withListing.files.some((x) => x.rel === 'itch-io/itch-page.md'));
    assert.deepEqual(withListing.otherGames, ['itch-io/screenshot-2-fun-board-mid-play.png', 'itch-io/screenshot-3-ripple-board.png']);
  } finally { f.done(); }
});

test('the release verb says which files of another game it left out of the snapshot', async () => {
  const f = fake();
  try {
    await goodDist(f.root);
    write(f.root, 'itch-io-kit/dist/single-file/night-lamp.html', page('0.2.0'));
    const r = spawnSync(process.execPath, [CLI, 'release', 'snapshot', '--root', f.root], { encoding: 'utf8', cwd: ROOT });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /left out, they are not Fixture Demo 1\.0\.0: single-file\/night-lamp\.html/);
    assert.ok(!fs.existsSync(path.join(f.root, 'itch-io-kit/releases/1.0.0/single-file/night-lamp.html')));
    assert.ok(fs.existsSync(path.join(f.root, 'itch-io-kit/releases/1.0.0/single-file/fixture-demo.html')));
  } finally { f.done(); }
});

test('writeSnapshot: a leftover .partial folder is moved aside, never deleted; the plan refuses nothing outside dist/', async () => {
  const f = fake();
  try {
    write(f.root, 'itch-io-kit/dist/single-file/fixture-demo.html', 'a');
    write(f.root, 'itch-io-kit/releases/1.0.0.partial/junk.txt', 'old');
    const plan = planSnapshot({ root: f.root, config, kit });
    assert.deepEqual(plan.files.map((x) => x.rel), ['single-file/fixture-demo.html']);
    writeSnapshot({ root: f.root, plan });
    assert.equal(fs.existsSync(path.join(f.root, 'itch-io-kit/releases/1.0.0/MANIFEST.txt')), true);
    const aside = path.join(f.root, 'tmp/safe-to-delete/releases');
    assert.equal(fs.readFileSync(path.join(aside, fs.readdirSync(aside)[0], 'junk.txt'), 'utf8'), 'old');
    assert.throws(() => writeSnapshot({ root: f.root, plan }), ReleaseError);
    assert.throws(() => writeSnapshot({ root: f.root, plan: { ...plan, dir: path.join(f.root, 'itch-io-kit/releases/9.9.9'), files: [] } }), /nothing to release/);
  } finally { f.done(); }
});

test('planSnapshot: a kit\'s own itch scenes (kit.itch.scenes) name the screenshots that belong to its game; the SDK default names are then another game\'s', () => {
  const f = fake();
  try {
    for (const rel of ['itch-io-kit/dist/itch-io/screenshot-2-custom-play.png', 'itch-io-kit/dist/itch-io/screenshot-3-custom-mode.png', 'itch-io-kit/dist/itch-io/screenshot-2-play.png', 'itch-io-kit/dist/itch-io/screenshot-3-later.png']) write(f.root, rel, 'x');
    const scenes = { 'night-lamp': { play: { name: 'screenshot-2-custom-play.png', steps: [] }, mode: { name: 'screenshot-3-custom-mode.png', steps: [] } } };
    const mine = { ...config, slug: 'night-lamp', title: 'Night Lamp', version: '0.2.0' };
    const plan = planSnapshot({ root: f.root, config: mine, kit: { ...kit, itch: { scenes } }, hasListing: false });
    assert.deepEqual(plan.files.map((x) => x.rel), ['itch-io/screenshot-2-custom-play.png', 'itch-io/screenshot-3-custom-mode.png']);
    assert.deepEqual(plan.otherGames, ['itch-io/screenshot-2-play.png', 'itch-io/screenshot-3-later.png']);
  } finally { f.done(); }
});
