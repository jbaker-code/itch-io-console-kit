/**
 * dev-server.test.mjs — `dev serve`'s server (src/build/dev-server.mjs) and the texts the about screen
 * gets (src/build/shell-texts.mjs).
 *
 * Guards: the server starts on port 0, serves the page (title, one <link> per stylesheet in build order, the
 * dev-boot module), the kit's entry under /kit/ with its SDK import rewritten to /sdk/, the SDK modules under /sdk/ and
 * through ../, the font, /rom byte for byte, /config.json and /texts.json; nothing outside src/ is reachable
 * (traversal, encoded traversal); only GET and HEAD; a broken game config answers 500 with the loader's message
 * rather than crashing; close() stops it. (The `dev serve` CLI tests are in dev-cli.test.mjs.)
 * collectTexts picks up about.md, the privacy policy and the game's own licence file, and a missing one is null;
 * licenceComment holds the kit's and the SDK's NOTICE and the emulator's LICENSE and refuses a "--".
 * Scratch game folders live under os.tmpdir()/itch-io-console-kit/t2-03/ and are removed after.
 *
 * Run: node --test src/tests/unit/dev-server.test.mjs
 */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDevServer, resolveRequest, renderDevPage, rewriteSdkImports } from '../../build/dev-server.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { fixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { collectTexts, licenceComment, gameLicenceFile } from '../../build/shell-texts.mjs';
import { listGameFolder } from '../../build/game-folder.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

const kit = await fixtureKit();
const ROOT = FIXTURE_DIR;
const TMP = fs.realpathSync(os.tmpdir());
const scratch = [];
after(() => { for (const d of scratch) if (d.startsWith(TMP + path.sep)) fs.rmSync(d, { recursive: true, force: true }); });
function tmpGame(files) {
  fs.mkdirSync(path.join(scratchRoot(SDK_ROOT), 't2-03'), { recursive: true });
  const d = fs.mkdtempSync(path.join(scratchRoot(SDK_ROOT), 't2-03', 'game-'));
  scratch.push(d);
  fs.copyFileSync(path.join(ROOT, 'example/game.fix'), path.join(d, 'game.fix'));
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(d, f), text);
  return d;
}

test('dev serve: page, modules through ../, font, ROM, config and texts; nothing outside src/; GET and HEAD only', async () => {
  const server = await createDevServer({ root: ROOT, gameDir: 'example', kit, port: 0 });
  try {
    assert.match(server.url, /^http:\/\/127\.0\.0\.1:\d+\/$/);
    assert.ok(server.port > 0);
    const get = (p, init) => fetch(new URL(p, server.url), init);

    const page = await get('/');
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /text\/html/);
    assert.equal(page.headers.get('cache-control'), 'no-store');
    const html = await page.text();
    assert.match(html, /<title>Fixture Demo \(dev\)<\/title>/);
    const sheets = [...html.matchAll(/<link rel="stylesheet" href="\/styles\/([\w-]+\.css)">/g)].map((m) => m[1]);
    assert.deepEqual(sheets.slice(0, 2), ['base.css', 'theme-fixture.css'], 'the build\'s CSS order');
    assert.ok(sheets.includes('about.css') && sheets.includes('start-screen.css') && sheets.includes('font.css'));
    assert.match(html, /<script type="module" src="\/__console-kit\/dev-boot\.mjs"><\/script>/);
    assert.match(html, /<canvas id="console-kit-screen"/);

    const entry = await get('/kit/shell/entry.mjs');
    assert.equal(entry.status, 200);
    assert.match(entry.headers.get('content-type'), /text\/javascript/);
    const entrySrc = fs.readFileSync(path.join(ROOT, 'src/shell/entry.mjs'), 'utf8');
    assert.ok(entrySrc.includes("'@jbaker-code/itch-io-console-kit/shell/boot.mjs'"));
    assert.equal(await entry.text(), entrySrc.replace("'@jbaker-code/itch-io-console-kit/shell/boot.mjs'", "'/sdk/shell/boot.mjs'"), 'the SDK import is rewritten, nothing else');
    const sdkBoot = await get('/sdk/shell/boot.mjs');
    assert.equal(await sdkBoot.text(), fs.readFileSync(path.join(SDK_ROOT, 'src/shell/boot.mjs'), 'utf8'), 'SDK files are served as they are');
    for (const p of ['/kit/emulator/fixture-adapter.mjs', '/kit/console.mjs', '/shell/boot.mjs', '/screens/start-screen.mjs', '/runtime/display.mjs', '/emulator/adapter.mjs', '/styles/theme-fixture.css', '/styles/font.css']) assert.equal((await get(p)).status, 200, p);
    const font = await get('/assets/fonts/PressStart2P-Regular.ttf');
    assert.equal(font.headers.get('content-type'), 'font/ttf');
    assert.equal(Buffer.from(await font.arrayBuffer()).length, fs.statSync(path.join(SDK_ROOT, 'src/assets/fonts/PressStart2P-Regular.ttf')).size, 'the SDK\'s font');

    const rom = Buffer.from(await (await get('/rom')).arrayBuffer());
    assert.ok(rom.equals(fs.readFileSync(path.join(ROOT, 'example/game.fix'))), 'the ROM, byte for byte');
    const config = await (await get('/config.json')).json();
    assert.equal(config.slug, 'fixture-demo');
    assert.equal(config.harness.version, JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version);
    assert.equal(config.harness.name, 'itch-io-fixture-kit');
    const texts = await (await get('/texts.json')).json();
    assert.deepEqual(texts.licences.map((l) => l.id), ['harness', 'sdk', 'fakecore', 'font']);
    const boot = await (await get('/__console-kit/dev-boot.mjs')).text();
    assert.match(boot, /import\('\/kit\/shell\/entry\.mjs'\)/);
    assert.equal(await (await get('/__console-kit/assets.json')).text(), '[]', 'no assets listed for a kit without any');
    assert.equal((await get('/__console-kit/asset/nope')).status, 404);

    for (const p of ['/../package.json', '/%2e%2e/package.json', '/..%2f..%2fpackage.json', '/nope.mjs', '/build/../../LICENSE', '/kit/../../package.json', '/sdk/../../package.json', '/sdk/%2e%2e/%2e%2e/package.json']) assert.equal((await get(p)).status, 404, p);
    assert.equal((await get('/shell/boot.mjs', { method: 'POST' })).status, 405);
    const head = await get('/shell/boot.mjs', { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
  } finally {
    await server.close();
  }
  await assert.rejects(fetch(server.url), 'closed');
});

test('dev serve: a broken game config answers 500 with the loader\'s message', async () => {
  const dir = tmpGame({ 'build-config.json': '{ "title": 7 }' });
  const server = await createDevServer({ root: ROOT, gameDir: dir, kit, port: 0 });
  try {
    const r = await fetch(new URL('/config.json', server.url));
    assert.equal(r.status, 500);
    assert.match(await r.text(), /title/);
  } finally {
    await server.close();
  }
});

test('resolveRequest: the SDK\'s src/shell first, then its src/, then the kit\'s src/; /kit/ and /sdk/ are their own roots; never outside', () => {
  const at = (urlPath) => resolveRequest({ root: ROOT, urlPath, kit });
  assert.deepEqual(at('/shell/boot.mjs'), { file: path.join(SDK_ROOT, 'src/shell/boot.mjs'), rewrite: false }, 'src/<path> after src/shell/<path>');
  assert.deepEqual(at('/boot.mjs'), { file: path.join(SDK_ROOT, 'src/shell/boot.mjs'), rewrite: false });
  assert.deepEqual(at('/build/layout.mjs'), { file: path.join(SDK_ROOT, 'src/build/layout.mjs'), rewrite: false });
  assert.deepEqual(at('/kit/shell/entry.mjs'), { file: path.join(ROOT, 'src/shell/entry.mjs'), rewrite: true });
  assert.deepEqual(at('/sdk/shell/boot.mjs'), { file: path.join(SDK_ROOT, 'src/shell/boot.mjs'), rewrite: false });
  assert.deepEqual(at('/styles/theme-fixture.css'), { file: path.join(ROOT, 'src/shell/styles/theme-fixture.css'), rewrite: false });
  assert.deepEqual(at('/styles/base.css'), { file: path.join(SDK_ROOT, 'src/shell/styles/base.css'), rewrite: false });
  assert.deepEqual(at('/vendor/fakecore/VERSION'), { file: path.join(ROOT, 'src/vendor/fakecore/VERSION'), rewrite: false }, 'a kit file no SDK file shadows');
  for (const urlPath of ['/../LICENSE', '/kit/../LICENSE', '/sdk/../../LICENSE', '/%00', '/screens', '/styles/nope.css', '/kit/nope.mjs']) assert.equal(at(urlPath), null, urlPath);
  assert.equal(at('/%E0%A4%A'), null, 'a bad escape is a 404, not a crash');
  assert.match(renderDevPage({ root: ROOT, title: 'A <b>', kit }), /<title>A &lt;b&gt; \(dev\)<\/title>/);
});

test('rewriteSdkImports: only the SDK package\'s import and export-from specifiers, through its exports map', () => {
  const src = [
    "import { boot } from '@jbaker-code/itch-io-console-kit/shell/boot.mjs';",
    'import "@jbaker-code/itch-io-console-kit/shell/boot.mjs";',
    "export * from '@jbaker-code/itch-io-console-kit/emulator/adapter.mjs';",
    "import x from 'other-package/shell/boot.mjs';",
    "const s = 'not an import: @jbaker-code/itch-io-console-kit/shell/boot.mjs';",
  ].join('\n');
  assert.equal(rewriteSdkImports(src), [
    "import { boot } from '/sdk/shell/boot.mjs';",
    'import "/sdk/shell/boot.mjs";',
    "export * from '/sdk/emulator/adapter.mjs';",
    "import x from 'other-package/shell/boot.mjs';",
    "const s = 'not an import: @jbaker-code/itch-io-console-kit/shell/boot.mjs';",
  ].join('\n'));
  assert.throws(() => rewriteSdkImports("import x from '@jbaker-code/itch-io-console-kit/nope/x.mjs';"), /is not exported by @jbaker-code\/itch-io-console-kit/);
});

// ── shell-texts.mjs ──

test('collectTexts: the about text, the privacy policy and the game\'s own licence file; a missing one is null', () => {
  const dir = tmpGame({ 'about.md': 'About\r\nme', 'privacy-policy.md': 'Nothing collected.', 'LICENSE.txt': 'MIT, honest', 'notes.txt': 'x' });
  const texts = collectTexts({ root: ROOT, gameDir: dir, listing: listGameFolder(dir, { kit }), config: { title: 'Mine' }, kit });
  assert.equal(texts.about, 'About\nme', 'CRLF normalised');
  assert.equal(texts.privacy, 'Nothing collected.');
  assert.deepEqual(texts.licences.map((l) => [l.id, l.name, l.licence]), [
    ['harness', 'itch-io-fixture-kit', 'Apache-2.0'],
    ['sdk', '@jbaker-code/itch-io-console-kit', 'Apache-2.0'],
    ['fakecore', 'fakecore 0.0.1', 'Apache-2.0'],
    ['font', 'Press Start 2P font', 'SIL Open Font License 1.1'],
    ['game', 'Mine', 'LICENSE.txt'],
  ]);
  assert.equal(texts.licences[4].text, 'MIT, honest');
  assert.ok(texts.licences[0].text.startsWith(fs.readFileSync(path.join(ROOT, 'NOTICE'), 'utf8').trim()), 'the kit entry is NOTICE then LICENSE');
  const ex = path.join(ROOT, 'example');
  const full = collectTexts({ root: ROOT, gameDir: ex, listing: listGameFolder(ex, { kit }), kit });
  assert.equal(full.about, fs.readFileSync(path.join(ex, 'about.md'), 'utf8'));
  assert.equal(full.privacy, fs.readFileSync(path.join(ex, 'privacy-policy.txt'), 'utf8'));
  assert.equal(full.licences.length, 4, 'no game licence in example/');
  const bare = tmpGame({});
  const none = collectTexts({ root: ROOT, gameDir: bare, listing: listGameFolder(bare, { kit }), kit });
  assert.equal(none.about, null);
  assert.equal(none.privacy, null);
});

test('gameLicenceFile: LICENSE, LICENCE or COPYING at the top of the folder, .txt, .md or none', () => {
  assert.equal(gameLicenceFile(['a.txt', 'LICENSE.md', 'LICENSE.txt']), 'LICENSE.md');
  assert.equal(gameLicenceFile(['licence']), 'licence');
  assert.equal(gameLicenceFile(['COPYING.txt']), 'COPYING.txt');
  assert.equal(gameLicenceFile(['docs/LICENSE.txt', 'LICENSE.pdf', 'MY-LICENSE.txt']), null);
  assert.equal(gameLicenceFile(undefined), null);
});

test('licenceComment: the kit\'s NOTICE, the SDK\'s NOTICE and the emulator\'s LICENSE in one comment; a "--" in any is refused', () => {
  const c = licenceComment({ root: ROOT, kit });
  assert.ok(c.startsWith('<!--\n') && c.endsWith('\n-->'));
  assert.doesNotMatch(c.slice(4, -3), /--/);
  assert.ok(c.includes(fs.readFileSync(path.join(ROOT, 'NOTICE'), 'utf8').trim()));
  assert.ok(c.includes(fs.readFileSync(path.join(SDK_ROOT, 'NOTICE'), 'utf8').trim()));
  assert.ok(c.includes(fs.readFileSync(path.join(ROOT, 'src/vendor/fakecore/LICENSE'), 'utf8').trim()));
  assert.ok(c.includes('==== fakecore 0.0.1 LICENSE ===='));
  const fake = fs.mkdtempSync(path.join(scratchRoot(SDK_ROOT), 't2-03', 'root-'));
  scratch.push(fake);
  fs.mkdirSync(path.join(fake, 'src/vendor/fakecore'), { recursive: true });
  fs.writeFileSync(path.join(fake, 'NOTICE'), 'a -- b');
  fs.writeFileSync(path.join(fake, 'src/vendor/fakecore/LICENSE'), 'x');
  assert.throws(() => licenceComment({ root: fake, kit }), /NOTICE contains "--"/);
  fs.writeFileSync(path.join(fake, 'NOTICE'), 'ok');
  fs.renameSync(path.join(fake, 'src/vendor/fakecore/LICENSE'), path.join(fake, 'src/vendor/fakecore/LICENSE.gone'));   // moved, not deleted
  assert.throws(() => licenceComment({ root: fake, kit }), /could not be read/);
  assert.throws(() => licenceComment({ root: ROOT, kit: { ...kit, texts: { ...kit.texts, licenceCommentIntro: ['bad -- line'] } } }), /licenceCommentIntro contains "--"/);
});

test('collectTexts: every game licence file the zip ships gets an entry, not only the first', () => {
  const dir = tmpGame({ LICENSE: 'one', 'COPYING.md': 'two' });
  const texts = collectTexts({ root: ROOT, gameDir: dir, listing: listGameFolder(dir, { kit }), config: { title: 'Mine' }, kit });
  assert.deepEqual(texts.licences.filter((l) => l.id.startsWith('game')).map((l) => [l.id, l.file, l.text]), [['game', 'COPYING.md', 'two'], ['game-2', 'LICENSE', 'one']]);
});
