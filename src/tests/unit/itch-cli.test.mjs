/**
 * itch-cli.test.mjs — the `<command> itch` verbs end to end on example/, into a scratch folder under os.tmpdir()
 * (--out), and `itch verify`'s five checks: all pass on the real kit, and each one goes red on a copy of the zip
 * broken in the one way that check guards.
 *
 *   1 an extra file in the zip, then a missing licence file      2 an index.html that throws on load (page error)
 *   3 an index.html that throws only when framed                 4 an index.html whose page scrolls sideways
 *   5 an image deleted, then an image at the wrong size
 * The browser checks drive real Chromium (Playwright). The zip's own tests are in itch-zip.test.mjs.
 * Run: node --test src/tests/unit/itch-cli.test.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { unzipTo } from '../../build/itch-zip.mjs';
import { encodePng } from '../../build/png.mjs';
import { chromium } from '@playwright/test';
import { renderImages } from '../../build/itch-images.mjs';
import { renderPage } from '../../build/itch-listing.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

// the fixture kit, copied so the CLI runs in it and nothing is written to the repo
const copy = await copyFixtureKit();
const kit = copy.kit;
const ROOT = copy.dir;
const CLI = path.join(ROOT, 'bin/fixture-itch');
const ZIP_NAME = 'fixture-demo-html5.zip';
const LICENCE_FILES = ['LICENSE.txt', 'NOTICE.txt', 'NOTICE.console-kit.txt', 'LICENSE.fakecore.txt', 'OFL.txt'].map((f) => `licenses/${f}`);
const base = path.join(scratchRoot(SDK_ROOT), 't3-02', `cli-${process.pid}`);
const OUT = path.join(base, 'out');
const GOOD = path.join(import.meta.dirname, '../fixtures/good');
const FLAT_ROM = path.join(import.meta.dirname, '../fixtures/roms/flat.fix');
const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', cwd: ROOT });
const zip = (cwd, out, ...files) => { const r = spawnSync('zip', ['-q', '-X', out, ...files], { cwd, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); };
let n = 0;
const scratch = () => { const d = path.join(base, `w${++n}`); fs.mkdirSync(d, { recursive: true }); return d; };
const verify = (args) => cli('itch', 'verify', '--out', OUT, ...args);
const failed = (r, num) => {
  assert.equal(r.status, 1, `exit 1\n${r.stdout}${r.stderr}`);
  assert.match(r.stdout, new RegExp(`FAIL ${num} `));
  return r.stdout;
};

// a copy of the real zip with index.html rewritten by `edit`
function brokenZip(edit) {
  const dir = scratch();
  unzipTo(path.join(OUT, ZIP_NAME), dir);
  const f = path.join(dir, 'index.html');
  fs.writeFileSync(f, edit(fs.readFileSync(f, 'utf8')));
  const out = path.join(dir, 'broken.zip');
  zip(dir, out, 'index.html', 'README.txt', ...LICENCE_FILES, 'privacy-policy.txt');
  return out;
}

const SINGLE = path.join(ROOT, 'itch-io-kit/dist/single-file/fixture-demo.html');
const SINGLE_FILE = SINGLE;
before(() => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = cli('build', 'single');   // the built single file the itch verbs ship
  assert.equal(b.status, 0, b.stdout + b.stderr);
});
after(() => { copy.cleanup(); if (base.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(base, { recursive: true, force: true }); });   // our own per-pid folder

test('zip, images and listing build the kit into --out; a second zip run reports unchanged', () => {
  const z = cli('itch', 'zip', '--out', OUT);
  assert.equal(z.status, 0, z.stderr);
  assert.match(z.stdout, /fixture-demo-html5\.zip \d+ bytes \(8 files/);
  assert.match(z.stdout, /^ {2}index\.html$/m);
  assert.match(cli('itch', 'zip', '--out', OUT).stdout, /^unchanged /);
  const ls = cli('itch', 'listing', '--out', OUT);
  assert.equal(ls.status, 1, 'the images are not made yet, so the listing says which are missing');
  assert.match(ls.stderr, /cover\.png: missing/);
  const im = cli('itch', 'images', '--out', OUT);
  assert.equal(im.status, 0, im.stderr);
  for (const f of ['cover.png', 'screenshot-1-start.png', 'screenshot-2-play.png', 'screenshot-3-later.png', 'promo-social-1200x630.png', 'favicon-512.png']) assert.ok(fs.existsSync(path.join(OUT, f)), f);
  const again = cli('itch', 'listing', '--out', OUT);
  assert.equal(again.status, 0, again.stderr);
  assert.equal(fs.readFileSync(path.join(OUT, 'itch-page.md'), 'utf8'), renderPage(fs.readFileSync(path.join(ROOT, 'example/itch-listing.md'), 'utf8'), kit));
});

test('images are byte-identical on a second run (the unchanged line, no moves)', () => {
  const r = cli('itch', 'images', '--out', OUT);
  assert.equal(r.status, 0, r.stderr);
  assert.equal((r.stdout.match(/^unchanged /gm) ?? []).length, 6, r.stdout);
});

test('verify on the real kit: all five checks pass', () => {
  const r = verify([]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (let i = 1; i <= 5; i++) assert.match(r.stdout, new RegExp(`PASS ${i} `));
  assert.match(r.stdout, /5 of 5 checks passed/);
});

test('verify 1: an extra file in the zip, a missing licence file, a changed index.html', () => {
  const dir = scratch();
  const copy = path.join(dir, 'copy.zip');
  fs.copyFileSync(path.join(OUT, ZIP_NAME), copy);
  fs.writeFileSync(path.join(dir, 'stray.txt'), 'x');
  zip(dir, copy, 'stray.txt');
  let out = failed(verify(['--zip', copy, '--only', '1']), 1);
  assert.match(out, /unexpected file in the zip: stray\.txt/);
  const without = path.join(dir, 'without.zip');
  const src = scratch();
  unzipTo(path.join(OUT, ZIP_NAME), src);
  zip(src, without, 'index.html', 'README.txt', ...LICENCE_FILES.filter((f) => f !== 'licenses/OFL.txt'), 'privacy-policy.txt');
  out = failed(verify(['--zip', without, '--only', '1']), 1);
  assert.match(out, /missing from the zip: licenses\/OFL\.txt/);
  // a changed index.html is not the single file
  const changed = brokenZip((html) => `${html}\n<!-- changed -->`);
  assert.match(failed(verify(['--zip', changed, '--only', '1']), 1), /not byte-identical|differs/);
});

test('verify 2: an index.html that throws on load fails the boot check', () => {
  const bad = brokenZip((html) => html.replace('<head>', '<head><script>throw new Error("boom on load")</script>'));
  const out = failed(verify(['--zip', bad, '--only', '2']), 2);
  assert.match(out, /boom on load/);
});

test('verify 3: an index.html that fails only when framed fails the cross-origin check and not the boot check', () => {
  const bad = brokenZip((html) => html.replace('<head>', '<head><script>if (window !== window.top) throw new Error("boom when framed")</script>'));
  const r = verify(['--zip', bad, '--only', '2,3']);
  assert.match(r.stdout, /PASS 2 /);
  assert.match(failed(r, 3), /boom when framed/);
});

test('verify 4: a page that scrolls sideways fails the layout check', () => {
  const bad = brokenZip((html) => html.replace('<head>', '<head><style>body { min-width: 3000px }</style>'));
  const r = verify(['--zip', bad, '--only', '2,4']);
  assert.match(r.stdout, /PASS 2 /);
  assert.match(failed(r, 4), /scrolls sideways/);
});

test('verify 5: a deleted image and an image at the wrong size fail the image check', () => {
  const dir = scratch();
  for (const f of fs.readdirSync(OUT)) fs.copyFileSync(path.join(OUT, f), path.join(dir, f));
  fs.renameSync(path.join(dir, 'cover.png'), path.join(dir, 'cover.old'));
  fs.writeFileSync(path.join(dir, 'favicon-512.png'), encodePng({ width: 64, height: 64, data: new Uint8Array(64 * 64 * 4) }));
  const r = cli('itch', 'verify', '--out', dir, '--only', '5');
  const out = failed(r, 5);
  assert.match(out, /cover\.png: missing/);
  assert.match(out, /favicon-512\.png: is 64 x 64, the asset table says 512 x 512/);
});

test('bad calls: an unknown option and a bad --only exit 2, a missing single file is refused with the fix named', () => {
  assert.equal(cli('itch', 'zip', '--nope').status, 2);
  assert.equal(cli('itch', 'verify', '--only', '9').status, 2);
  const r = cli('itch', 'verify', '--zip', path.join(base, 'no-such.zip'), '--out', OUT, '--only', '1,2');
  assert.equal(r.status, 1);
  assert.match(r.stdout, /FAIL 1 [\s\S]*does not exist/);
  assert.match(r.stdout, /FAIL 2 [\s\S]*does not exist/);
});

test('images: a page that logs an error is reported as a problem (the verb turns that into exit 1)', async () => {
  const dir = scratch();
  const page = path.join(dir, 'fake.html');
  // a stand-in for the single file: the hooks the renderer needs, a start-title, and one console error on load
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><canvas id="console-kit-screen" width="96" height="64"></canvas><h1 data-testid="start-title">t</h1>
<script>console.error('boom in the page'); let name = 'start';
window.__consoleKit = { screen: () => ({ name }), startGame() { name = 'game'; }, advanceFrame: () => 1, press() {}, release() {}, frameHash: () => 0 };</script>`);
  const { images, problems } = await renderImages({ root: ROOT, config: { slug: 'x', title: 'X', display: {} }, kit, chromium, singleFile: page, faviconFile: path.join(OUT, 'favicon-512.png') });
  assert.equal(images.length, 6);
  assert.ok(problems.some((p) => /boom in the page/.test(p)), problems.join('; '));
  const clean = await renderImages({ root: ROOT, config: { slug: 'x', title: 'X', display: {} }, kit, chromium, singleFile: SINGLE_FILE, faviconFile: path.join(OUT, 'favicon-512.png') });
  assert.deepEqual(clean.problems, []);
});


test('zip refuses a single file that is out of date with the source, exit 1 naming the fix', () => {
  const dir = scratch();
  const stale = path.join(dir, 'stale.html');
  fs.writeFileSync(stale, `${fs.readFileSync(SINGLE, 'utf8')}\n<!-- stale -->`);
  const out = path.join(dir, 'out');
  const r = cli('itch', 'zip', '--out', out, '--single', stale);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /out of date with the source.*build single/);
  assert.ok(!fs.existsSync(out), 'no zip was written');
  assert.equal(cli('itch', 'zip', '--out', out, '--single', path.join(dir, 'nope.html')).status, 1);
});

test('images: a page that logs an error makes the verb exit 1 and replaces nothing in --out', () => {
  const dir = scratch();
  const bad = path.join(dir, 'bad.html');
  fs.writeFileSync(bad, fs.readFileSync(SINGLE, 'utf8').replace('<head>', '<head><script>console.error("boom from the page")</script>'));
  const out = path.join(dir, 'out');
  fs.mkdirSync(out);
  fs.writeFileSync(path.join(out, 'cover.png'), 'the old cover');
  const r = cli('itch', 'images', '--out', out, '--single', bad);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /boom from the page/);
  assert.match(r.stderr, /nothing in .* was replaced/);
  assert.deepEqual(fs.readdirSync(out), ['cover.png'], 'no image written, none moved aside');
  assert.equal(fs.readFileSync(path.join(out, 'cover.png'), 'utf8'), 'the old cover');
});

test('an older, different output is moved aside beside it (--out outside the project), never deleted', () => {
  const out = path.join(scratch(), 'out');
  fs.mkdirSync(out);
  const old = (name, text) => { fs.writeFileSync(path.join(out, name), text); return name; };
  old(ZIP_NAME, 'an old zip');
  old('itch-page.md', 'an old page');
  assert.equal(cli('itch', 'zip', '--out', out).status, 0);
  cli('itch', 'listing', '--out', out);   // exits 1 here (no images in this folder); the page is still written
  const kept = (prefix) => fs.readdirSync(out).filter((f) => f.startsWith(`${prefix}.previous-`));
  assert.equal(kept(ZIP_NAME).length, 1, fs.readdirSync(out).join(', '));
  assert.equal(fs.readFileSync(path.join(out, kept(ZIP_NAME)[0]), 'utf8'), 'an old zip');
  assert.equal(kept('itch-page.md').length, 1);
  assert.equal(fs.readFileSync(path.join(out, kept('itch-page.md')[0]), 'utf8'), 'an old page');
  assert.match(fs.readFileSync(path.join(out, 'itch-page.md'), 'utf8'), /^# itch\.io project page/);
});

test('images --game <other> --out <dir> draws the favicon into scratch and never touches dist/electron/build/', () => {
  const dir = scratch();
  const game = path.join(dir, 'game');
  fs.cpSync(GOOD, game, { recursive: true });
  const slug = `q3-other-${process.pid}`;
  const cfgFile = path.join(game, 'build-config.json');
  fs.writeFileSync(cfgFile, JSON.stringify({ ...JSON.parse(fs.readFileSync(cfgFile, 'utf8')), slug }));
  const buildDir = path.join(ROOT, 'itch-io-kit/dist/electron/build');
  fs.mkdirSync(buildDir, { recursive: true });
  const before = fs.readdirSync(buildDir).sort().map((f) => [f, fs.readFileSync(path.join(buildDir, f)).toString('base64'), fs.statSync(path.join(buildDir, f)).mtimeMs]);
  const out = path.join(dir, 'out');
  const r = cli('itch', 'images', '--game', game, '--single', SINGLE, '--out', out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /dist\/ is not touched \(--out\)/);
  assert.ok(fs.existsSync(path.join(out, 'favicon-512.png')), 'the favicon is in --out');
  const after = fs.readdirSync(buildDir).sort().map((f) => [f, fs.readFileSync(path.join(buildDir, f)).toString('base64'), fs.statSync(path.join(buildDir, f)).mtimeMs]);
  assert.deepEqual(after, before, 'itch-io-kit/dist/electron/build/ (icon.png included) is byte-identical and nothing new is in it');
  assert.ok(!fs.readdirSync(buildDir).some((f) => f.includes(slug)));
});

test('verify 3 on a ROM that draws one flat colour: it passes with a note that "plays" is not proven, since no picture can change', () => {
  const dir = scratch();
  const game = path.join(dir, 'game');
  fs.cpSync(GOOD, game, { recursive: true });
  fs.copyFileSync(FLAT_ROM, path.join(game, 'game.fix'));   // a ROM that draws one flat colour
  const out = path.join(dir, 'out');
  assert.equal(cli('build', 'single', '--game', game, '--out', out).status, 0);
  const single = path.join(out, 'fixture-game.html');
  assert.equal(cli('itch', 'zip', '--game', game, '--single', single, '--out', out).status, 0);
  const r = cli('itch', 'verify', '--game', game, '--zip', path.join(out, 'fixture-game-html5.zip'), '--only', '2,3');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /PASS 3 /);
  assert.match(r.stdout, /draws one flat colour.*"plays" is not proven/);
  assert.match(r.stdout, /2 of 2 checks passed/);
});

test('verify 4 and 5 on a game with no itch-listing.md ignore a stale itch-page.md in the folder: 4 runs at the suggested size, 5 says there is no page', () => {
  const dir = scratch();
  const game = path.join(dir, 'game');
  fs.cpSync(GOOD, game, { recursive: true });
  const out = path.join(dir, 'out');
  assert.equal(cli('build', 'single', '--game', game, '--out', out).status, 0);
  assert.equal(cli('itch', 'zip', '--game', game, '--single', path.join(out, 'fixture-game.html'), '--out', out).status, 0);
  fs.writeFileSync(path.join(out, 'itch-page.md'), '# another game\n\n![cover](cover.png)\n');   // what a game built earlier left in dist/itch-io
  const r = cli('itch', 'verify', '--game', game, '--out', out, '--zip', path.join(out, 'fixture-game-html5.zip'), '--only', '4,5');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /PASS 4 [\s\S]*at 288 x 192 \(the suggested size/);
  assert.match(r.stdout, /PASS 5 [\s\S]*no itch-listing\.md, so there is no itch-page\.md of its own/);
});

// ---- the itch framing page (src/itch/frame.html) sizes the picture from kit.display, not from a fixed 256 x 240

test('frame.html: a 256 x 240 picture is shown at exactly 384 x 360 (cover) and 512 x 480 (social), as before; a 96 x 64 picture keeps its shape', async () => {
  const browser = await chromium.launch();
  try {
    const frameUrl = new URL('../../itch/frame.html', import.meta.url).href;
    const dot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const font = `data:font/ttf;base64,${fs.readFileSync(path.join(import.meta.dirname, '../../assets/fonts/PressStart2P-Regular.ttf')).toString('base64')}`;
    const shown = async (layout, width, height) => {
      const page = await browser.newPage({ viewport: layout === 'cover' ? { width: 630, height: 500 } : { width: 1200, height: 630 } });
      try {
        await page.goto(frameUrl);
        await page.evaluate((a) => window.__frame.set(a), { layout, title: 'T', frame: dot, frameSize: { width, height }, font, background: '#000000' });
        await page.waitForFunction(() => window.__coverReady === true);
        return await page.evaluate(() => { const i = document.getElementById('frame'); return [i.style.width, i.style.height]; });
      } finally { await page.close(); }
    };
    assert.deepEqual(await shown('cover', 256, 240), ['384px', '360px']);
    assert.deepEqual(await shown('social', 256, 240), ['512px', '480px']);
    // 96 x 64 (3:2): the box is 384 x 360, so the width binds: 384 x 256, the same 3:2 shape; social 512 x 341
    assert.deepEqual(await shown('cover', 96, 64), ['384px', '256px']);
    assert.deepEqual(await shown('social', 96, 64), ['512px', '341px']);
    // a 160 x 144 picture (a handheld shape) is not stretched to the NES box either
    assert.deepEqual(await shown('cover', 160, 144), ['384px', '346px']);
  } finally { await browser.close(); }
});
