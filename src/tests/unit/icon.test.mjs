/**
 * icon.test.mjs — src/build/icon.mjs (plan and render) and the `build icon` verb.
 *
 * The render tests drive real Chromium through @playwright/test and decode the PNGs with the test-only decoder
 * (src/tests/lib/png-decode.mjs), so sizes and pixels are read from the bytes, not from what the code says it made.
 * The verb test runs the fixture bin in a scratch copy of the fixture kit and writes that copy's dist/electron/build/, which
 * is its job; a second run must report every file unchanged. The 1024 PNG pass-through case uses a PNG made here (the
 * fixture example's icon is an SVG).
 * Run: node --test src/tests/unit/icon.test.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import { planIcons, renderAll, renderIcon, withViewBox } from '../../build/icon.mjs';
import { FALLBACK_ICON } from '../../build/layout.mjs';
import { iconNames, ICON_SIZES } from '../../build/names.mjs';
import { listGameFolder } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { encodePng } from '../../build/png.mjs';
import { decodePng, rgbaAt } from '../lib/png-decode.mjs';
import { fixtureKit, copyFixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

const kit = await fixtureKit();
const ROOT = FIXTURE_DIR;
const EXAMPLE = path.join(ROOT, 'example');
const GOOD = path.join(ROOT, '../good');
const copy = await copyFixtureKit();
const CLI = path.join(copy.dir, 'bin/fixture-itch');

const plan = (dir, over = {}) => {
  const listing = { ...listGameFolder(dir, { kit }), ...over };
  return planIcons({ root: ROOT, gameDir: dir, kit, listing, config: configFor(kit).loadConfig(dir, { harnessRoot: ROOT }).config });
};
const px = (png, x, y) => rgbaAt(png.rgba, png.width, x, y);

let browser;
const scratch = path.join(scratchRoot(SDK_ROOT), 't3-01', `icon-${process.pid}`);
before(async () => { browser = await chromium.launch(); fs.mkdirSync(scratch, { recursive: true }); });
after(async () => {
  await browser?.close();
  copy.cleanup();
  if (scratch.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(scratch, { recursive: true, force: true });
});

test('iconNames: the three outputs, named from the slug, under dist/electron/build/, at the sizes the targets need', () => {
  assert.deepEqual(iconNames({ slug: 'my-game' }), {
    master: { file: 'itch-io-kit/dist/electron/build/my-game-icon-1024.png', size: 1024 },
    favicon: { file: 'itch-io-kit/dist/electron/build/my-game-favicon-512.png', size: 512 },
    electron: { file: 'itch-io-kit/dist/electron/build/icon.png', size: 1024 },
  });
  assert.deepEqual(ICON_SIZES, { master: 1024, favicon: 512, electron: 1024 });
});

test('planIcons: the game\'s icon.png, its icon.svg, or the SDK\'s cartridge (or the kit\'s own fallback) when it has none', () => {
  const ex = plan(EXAMPLE);
  assert.deepEqual(ex.source, { kind: 'svg', file: path.join(EXAMPLE, 'icon.svg') });
  assert.deepEqual(ex.outputs.map((o) => [o.key, o.file, o.size]), [
    ['master', 'itch-io-kit/dist/electron/build/fixture-demo-icon-1024.png', 1024],
    ['favicon', 'itch-io-kit/dist/electron/build/fixture-demo-favicon-512.png', 512],
    ['electron', 'itch-io-kit/dist/electron/build/icon.png', 1024],
  ]);
  assert.deepEqual(plan(GOOD).source, { kind: 'svg', file: path.join(GOOD, 'icon.svg') });
  const none = plan(GOOD, { icon: null });
  assert.deepEqual(none.source, { kind: 'fallback', file: FALLBACK_ICON });
  assert.equal(FALLBACK_ICON, path.join(SDK_ROOT, 'src/assets/icon/cartridge.svg'));
  assert.ok(fs.existsSync(none.source.file));
  const own = planIcons({ root: ROOT, gameDir: GOOD, kit: { ...kit, shell: { ...kit.shell, fallbackIcon: 'example/icon.svg' } }, listing: { ...listGameFolder(GOOD, { kit }), icon: null }, config: configFor(kit).loadConfig(GOOD, { harnessRoot: ROOT }).config });
  assert.deepEqual(own.source, { kind: 'fallback', file: path.join(ROOT, 'example/icon.svg') }, 'a kit may name its own fallback icon');
});

test('withViewBox adds the viewBox an SVG with only a width and height implies, and leaves one that has it alone', () => {
  assert.match(withViewBox('<svg xmlns="x" width="16" height="16"><rect/></svg>'), /<svg xmlns="x" width="16" height="16" viewBox="0 0 16 16">/);
  const has = '<svg viewBox="0 0 8 8" width="1" height="1"/>';
  assert.equal(withViewBox(has), has);
  const bare = '<svg xmlns="x"/>';
  assert.equal(withViewBox(bare), bare);
});

test('a game\'s 1024 icon.png renders to a 1024 master byte for byte, a 512 favicon and the Electron icon', async () => {
  const game = path.join(scratch, 'png-game');
  fs.mkdirSync(game, { recursive: true });
  fs.copyFileSync(path.join(EXAMPLE, 'game.fix'), path.join(game, 'game.fix'));
  const data = new Uint8Array(1024 * 1024 * 4);
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) {
    const i = (y * 1024 + x) * 4;
    const red = ((x >> 6) + (y >> 6)) % 2 === 0;
    data.set(red ? [200, 20, 20, 255] : [20, 20, 200, 255], i);
  }
  const src = Buffer.from(encodePng({ width: 1024, height: 1024, data }));
  fs.writeFileSync(path.join(game, 'icon.png'), src);
  const p = plan(game);
  assert.deepEqual(p.source, { kind: 'png', file: path.join(game, 'icon.png') });
  const out = await renderAll({ plan: p, chromium });
  const by = Object.fromEntries(out.map((o) => [o.key, o]));
  assert.ok(by.master.bytes.equals(src), 'the 1024 PNG is passed through, not re-encoded');
  assert.ok(by.electron.bytes.equals(src));
  const fav = decodePng(by.favicon.bytes);
  assert.deepEqual([fav.width, fav.height], [512, 512]);
  const big = decodePng(src);
  // the favicon is the master scaled: the same colours land at half the coordinates
  assert.deepEqual(px(fav, 80, 80).slice(0, 3), px(big, 160, 160).slice(0, 3));
  assert.deepEqual(px(fav, 8, 8).slice(0, 3), px(big, 16, 16).slice(0, 3));
  assert.deepEqual(px(fav, 40, 8).slice(0, 3), px(big, 80, 16).slice(0, 3));
});

test('an SVG renders at every size, with its colours where the SVG puts them, and twice gives the same bytes', async () => {
  const p = plan(GOOD);                                           // a 16 × 16 SVG with no viewBox: all #c00
  const a = await renderAll({ plan: p, chromium });
  const b = await renderAll({ plan: p, chromium });
  assert.deepEqual(a.map((o) => o.bytes.equals(b.find((x) => x.key === o.key).bytes)), [true, true, true]);
  for (const o of a) {
    const png = decodePng(o.bytes);
    assert.deepEqual([png.width, png.height], [o.size, o.size], o.key);
    assert.deepEqual(px(png, 3, 3), [204, 0, 0, 255], `${o.key} corner`);
    assert.deepEqual(px(png, o.size - 4, o.size - 4), [204, 0, 0, 255], `${o.key} far corner (it scaled to fill)`);
  }
});

test('the fallback cartridge renders: 1024 × 1024, the dark background in the corner, the red label bar in the middle', async () => {
  const p = plan(GOOD, { icon: null });
  const [master] = await renderAll({ plan: p, chromium });
  const png = decodePng(master.bytes);
  assert.deepEqual([png.width, png.height], [1024, 1024]);
  assert.deepEqual(px(png, 4, 4), [30, 30, 30, 255]);
  assert.deepEqual(px(png, 512, 400), [196, 0, 29, 255]);
  const again = await renderAll({ plan: p, chromium });
  assert.ok(again[0].bytes.equals(master.bytes), 'deterministic');
});

test('a PNG that is not 1024 is scaled up by the browser, not passed through', async () => {
  const small = path.join(ROOT, '../big-icon/icon.png');           // 512 × 512
  const bytes = fs.readFileSync(small);
  const png = decodePng(await renderIcon({ bytes, kind: 'png', size: 1024, browser }));
  assert.deepEqual([png.width, png.height], [1024, 1024]);
  const same = await renderIcon({ bytes, kind: 'png', size: 512, browser });
  assert.ok(same.equals(bytes), 'asked for its own size, it is passed through');
});

test('build icon --game example: writes the three PNGs at their sizes, and a second run changes nothing', () => {
  const run = () => spawnSync(process.execPath, [CLI, 'build', 'icon', '--game', 'example'], { cwd: copy.dir, encoding: 'utf8' });
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /^icon source: example\/icon\.svg \(svg\)$/m);
  for (const o of Object.values(iconNames({ slug: 'fixture-demo' }))) {
    const png = decodePng(fs.readFileSync(path.join(copy.dir, o.file)));
    assert.deepEqual([png.width, png.height], [o.size, o.size], o.file);
  }
  const second = run();
  assert.equal(second.status, 0, second.stderr);
  assert.equal((second.stdout.match(/^unchanged /gm) ?? []).length, 3, second.stdout);
  assert.ok(!/^wrote /m.test(second.stdout));
});

test('build icon: bad usage exits 2, a missing folder exits 1, --help exits 0', () => {
  const cli = (...a) => spawnSync(process.execPath, [CLI, 'build', 'icon', ...a], { cwd: copy.dir, encoding: 'utf8' });
  assert.equal(cli('--bogus').status, 2);
  assert.equal(cli('--game').status, 2);
  const none = cli('--game', path.join(ROOT, '../nope'));
  assert.equal(none.status, 1);
  assert.match(none.stderr, /no such folder/);
  const help = cli('--help');
  assert.equal(help.status, 0);
  assert.match(help.stdout, /fixture-itch build icon \[--game <dir>\]/);
});
