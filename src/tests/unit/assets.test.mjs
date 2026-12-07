/**
 * assets.test.mjs — kit.shell.assets (build-plan 2.7): the page blocks single-file.mjs writes for a kit's non-module
 * assets (a binary blob as base64, a classic script), the reader boot hands to createAdapter (src/shell/assets.mjs), the
 * dev server's routes for them, and the refusals (a script holding "</script" or "<!--", a file that is not UTF-8, a name
 * listed twice, a missing file). The fixture adapter lets a test see from the pixels that both kinds arrived.
 * Run: node --test src/tests/unit/assets.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createAssets } from '../../shell/assets.mjs';
import { boot } from '../../shell/boot.mjs';
import { buildSingleFile, assetBlocks } from '../../build/single-file.mjs';
import { createDevServer } from '../../build/dev-server.mjs';
import { createAdapter } from '../fixtures/console/src/emulator/fixture-adapter.mjs';
import { DISPLAY, PAD } from '../fixtures/console/src/console.mjs';
import { fixtureKit, copyFixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';

const kit0 = await fixtureKit();
const ASSETS = [{ name: 'fixture.bin', file: 'src/assets/fixture.bin', kind: 'binary' }, { name: 'fixture-glue', file: 'src/assets/fixture-glue.js', kind: 'script' }];
const kit = { ...kit0, shell: { ...kit0.shell, assets: ASSETS } };

test('createAssets: has, bytes (decoded, cached), text, names; a missing or non-binary asset throws naming it', () => {
  const blocks = new Map([['p-a.bin', { id: 'p-a.bin', textContent: 'AQID\n', getAttribute: () => 'base64' }], ['p-glue', { id: 'p-glue', textContent: 'x = 1;', getAttribute: () => null }]]);
  const doc = { getElementById: (id) => blocks.get(id) ?? null, querySelectorAll: () => [...blocks.values()] };
  const assets = createAssets({ doc, prefix: 'p-', decodeBase64: (s) => Uint8Array.from(Buffer.from(s, 'base64')) });
  assert.equal(assets.has('a.bin'), true);
  assert.equal(assets.has('nope'), false);
  assert.deepEqual([...assets.bytes('a.bin')], [1, 2, 3]);
  assert.equal(assets.bytes('a.bin'), assets.bytes('a.bin'), 'cached: the same array');
  assert.equal(assets.text('glue'), 'x = 1;');
  assert.equal(assets.text('nope'), null);
  assert.deepEqual(assets.names(), ['a.bin', 'glue']);
  assert.throws(() => assets.bytes('nope'), /asset "nope" is not in this page/);
  assert.throws(() => assets.bytes('glue'), /asset "glue" is not a base64 block/);
  assert.throws(() => createAssets({ doc, prefix: 'p-' }).bytes('a.bin'), /needs decodeBase64/);
});

test('assetBlocks: in name order, each block of its kind (binary base64 with data-encoding, script classic); inlineData puts binaries first, then scripts', () => {
  const blocks = assetBlocks(FIXTURE_DIR, kit);
  assert.deepEqual(blocks.map((b) => b.kind), ['script', 'binary'], 'name order: "fixture-glue" sorts before "fixture.bin"');
  assert.match(blocks[1].html, /^<script type="text\/plain" id="console-kit-asset-fixture\.bin" data-encoding="base64">\n[A-Za-z0-9+/=]+\n<\/script>$/);
  assert.match(blocks[0].html, /^<script id="console-kit-asset-fixture-glue">\n/);
});

test('the built page carries the blocks after the ROM and before the module script, and a second build is byte-identical', () => {
  const a = buildSingleFile({ root: FIXTURE_DIR, gameDir: 'example', kit });
  const b = buildSingleFile({ root: FIXTURE_DIR, gameDir: 'example', kit });
  assert.equal(a.html, b.html);
  const at = (s) => a.html.indexOf(s);
  const rom = at('id="console-kit-rom"');
  const bin = at('id="console-kit-asset-fixture.bin" data-encoding="base64"');
  const glue = at('<script id="console-kit-asset-fixture-glue">');
  const mod = at('<script type="module">');
  assert.ok(rom > 0 && bin > rom && glue > bin && mod > glue, `order: rom ${rom}, binary ${bin}, script ${glue}, module ${mod}`);
  const m = a.html.match(/id="console-kit-asset-fixture\.bin" data-encoding="base64">\n([\s\S]*?)\n<\/script>/);
  assert.deepEqual([...Buffer.from(m[1].replace(/\n/g, ''), 'base64')], [...fs.readFileSync(path.join(FIXTURE_DIR, 'src/assets/fixture.bin'))]);
  assert.match(a.html, /<script id="console-kit-asset-fixture-glue">\n\/\/ the fixture kit's classic-script asset[\s\S]*?globalThis\.__fixtureGlue = 42;\n<\/script>/);
  // the same kit without the assets: no asset blocks at all
  assert.doesNotMatch(buildSingleFile({ root: FIXTURE_DIR, gameDir: 'example', kit: kit0 }).html, /id="console-kit-asset-/);
});

test('both kinds reach the adapter: booted with the page\'s own blocks the picture is tinted, without them it is not', async () => {
  const html = buildSingleFile({ root: FIXTURE_DIR, gameDir: 'example', kit }).html;
  const blockOf = (id) => html.match(new RegExp(`id="${id}"[^>]*>\\n([\\s\\S]*?)\\n</script>`))[1];
  const hash = async (blocks) => {
    const els = new Map();
    const el = (id, extra = {}) => { const e = { id, hidden: false, textContent: '', innerHTML: '', dataset: {}, style: {}, classList: { add() {}, remove() {}, contains: () => false, toggle() {} }, addEventListener() {}, removeEventListener() {}, querySelector: () => el(null), querySelectorAll: () => [], contains: () => false, closest: () => null, focus() {}, ...extra }; if (id) els.set(id, e); return e; };
    const cfg = JSON.parse(html.match(/id="console-kit-config">(.*?)<\/script>/s)[1]);
    el('console-kit-config', { textContent: JSON.stringify(cfg) }); el('console-kit-rom', { textContent: blockOf('console-kit-rom') });
    el('console-kit-screen', { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) });
    for (const id of ['console-kit-stage', 'console-kit-start', 'console-kit-overlay', 'console-kit-about', 'console-kit-toast', 'console-kit-error']) el(id);
    for (const [id, textContent] of Object.entries(blocks)) el(id, { textContent, getAttribute: (k) => (k === 'data-encoding' ? 'base64' : null) });
    const win = { document: { hidden: false, getElementById: (id) => els.get(id) ?? null, querySelectorAll: () => [...els.values()].filter((e) => e.id.startsWith('console-kit-asset-')), documentElement: { style: { setProperty() {} } }, addEventListener() {}, removeEventListener() {}, activeElement: null },
      innerWidth: 800, innerHeight: 600, addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, setTimeout: () => 1, clearTimeout() {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} } };
    await boot({ createAdapter, aspects: DISPLAY.aspects, pad: PAD, defaultTheme: 'fixture', win });
    assert.equal(els.get('console-kit-error').textContent, '');
    win.__consoleKit.advanceFrame(1);
    return win.__consoleKit.frameHash();
  };
  const plain = await hash({});
  globalThis.__fixtureGlue = undefined;
  new Function(blockOf('console-kit-asset-fixture-glue'))();   // what the browser does with the classic <script> before the module runs
  try {
    const withBoth = await hash({ 'console-kit-asset-fixture.bin': blockOf('console-kit-asset-fixture.bin') });
    assert.equal(globalThis.__fixtureGlue, 42);
    assert.notEqual(withBoth, plain, 'the picture differs when the binary and the script asset arrived');
  } finally { delete globalThis.__fixtureGlue; }
});

test('refusals: a script holding </script or <!--, a file that is not UTF-8, a name listed twice, a missing file', async () => {
  const copy = await copyFixtureKit();
  try {
    const put = (name, bytes) => { fs.writeFileSync(path.join(copy.dir, 'src/assets', name), bytes); };
    put('bad1.js', 'var s = "</script>";\n'); put('bad2.js', 'var s = "<!--";\n'); put('bad3.js', Buffer.from([0xff, 0xfe, 0x41]));
    const mk = (assets) => ({ ...copy.kit, shell: { ...copy.kit.shell, assets } });
    const run = (assets) => () => assetBlocks(copy.dir, mk(assets));
    assert.throws(run([{ name: 'bad1', file: 'src/assets/bad1.js', kind: 'script' }]), /bad1 \(src\/assets\/bad1\.js\) contains "<\/script"/);
    assert.throws(run([{ name: 'bad2', file: 'src/assets/bad2.js', kind: 'script' }]), /contains "<!--"/);
    assert.throws(run([{ name: 'bad3', file: 'src/assets/bad3.js', kind: 'script' }]), /is not valid UTF-8/);
    assert.throws(run([{ name: 'a', file: 'src/assets/fixture.bin', kind: 'binary' }, { name: 'a', file: 'src/assets/fixture.bin', kind: 'binary' }]), /"a" is listed twice/);
    assert.throws(run([{ name: 'gone', file: 'src/assets/gone.bin', kind: 'binary' }]), /gone: no such file/);
    assert.doesNotThrow(run([{ name: 'ok', file: 'src/assets/bad3.js', kind: 'binary' }]), 'a binary may hold any bytes, "</script" included');
  } finally { copy.cleanup(); }
});

test('the dev server lists the assets, serves each one\'s bytes, and dev-boot writes the same blocks', async () => {
  const server = await createDevServer({ root: FIXTURE_DIR, gameDir: 'example', kit, port: 0 });
  try {
    const get = (p) => fetch(new URL(p, server.url));
    assert.deepEqual(await (await get('/__console-kit/assets.json')).json(), [{ name: 'fixture.bin', kind: 'binary' }, { name: 'fixture-glue', kind: 'script' }]);
    const bin = await get('/__console-kit/asset/fixture.bin');
    assert.deepEqual([...Buffer.from(await bin.arrayBuffer())], [...fs.readFileSync(path.join(FIXTURE_DIR, 'src/assets/fixture.bin'))]);
    const glue = await get('/__console-kit/asset/fixture-glue');
    assert.match(glue.headers.get('content-type'), /javascript/);
    assert.match(await glue.text(), /__fixtureGlue = 42/);
    const boot = await (await get('/__console-kit/dev-boot.mjs')).text();
    assert.match(boot, /console-kit-asset-/);
    assert.equal((await get('/__console-kit/asset/nope')).status, 404);
    assert.equal((await get('/__console-kit/asset/../../package.json')).status, 404);
  } finally { await server.close(); }
});
