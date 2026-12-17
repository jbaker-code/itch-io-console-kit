/**
 * itch-screenshots-config.test.mjs — Phase 05 (M2, M3): the game's own config drives the itch screenshots and the ROM check, with
 * the kit's tables and the SDK's neutral defaults behind it.
 *
 * Pure: precedence config.itch.screenshots[] → kit.itch.scenes[slug] → default scene; any number of shots; names and captions;
 * the step-tuple SHAPE is validated and button names only against the buttons the caller passes (no console fact in the SDK).
 * The three callers agree: the listing (rows and captions), the release output set (names) and `itch images` (real Chromium:
 * three configured shots come out, they differ, and no Menu button is in them). `rom check` takes verify.romCheck.presses from the
 * game's itch-io-kit.cfg, an env var beats the file, and --presses beats both.
 * Scratch: a copy of the fixture kit under os.tmpdir()/itch-io-console-kit/ (removed in after()).
 * Run: node --test src/tests/unit/itch-screenshots-config.test.mjs
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { chromium } from '@playwright/test';
import { shotsFor, sceneNames, sourceFor, validateShots, ScreenshotError } from '../../build/itch-scenes.mjs';
import { fillTemplate } from '../../build/itch-listing.mjs';
import { ownOutputs } from '../../build/output-set.mjs';
import { renderImages } from '../../build/itch-images.mjs';
import { ITCH_LISTING_TEMPLATE } from '../../build/layout.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchDir } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const copy = await copyFixtureKit();
const kit = copy.kit;
const CLI = path.join(copy.dir, 'bin/fixture-itch');
const BUTTONS = kit.schema.BUTTONS;
const scratch = scratchDir(SDK_ROOT, 'kit-polish-05', `shots-${process.pid}`);
fs.mkdirSync(scratch, { recursive: true });
after(() => { copy.cleanup(); if (scratch.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(scratch, { recursive: true, force: true }); });   // our own per-pid folder

const MINE = [
  { name: 'menu', caption: 'The title menu', steps: [['wait', 101]] },
  { name: 'screenshot-3-fight.png', caption: 'Mid-fight', steps: [['wait', 500], ['tap', 'start', 6, 200]] },
  { name: 'later', caption: 'Much later', steps: [['wait', 500], ['tap', 'start', 6, 20], ['hold', 'right'], ['wait', 30], ['release', 'right'], ['wait', 4]] },
];
const KIT_SCENES = { 'my-game': { play: { name: 'screenshot-2-kitplay.png', steps: [['wait', 1]] }, mode: { name: 'screenshot-3-kitmode.png', steps: [['wait', 2]] } } };
const config = (screenshots = []) => ({ slug: 'my-game', title: 'My Game', version: '1.0.0', itch: { screenshots } });
const kitWith = (scenes) => ({ ...kit, itch: { ...kit.itch, scenes } });

test('precedence: config.itch.screenshots → kit.itch.scenes[slug] → the neutral default', () => {
  assert.deepEqual(sceneNames('my-game', sourceFor(config(MINE), kitWith(KIT_SCENES))), ['screenshot-2-menu.png', 'screenshot-3-fight.png', 'screenshot-4-later.png']);
  assert.deepEqual(sceneNames('my-game', sourceFor(config(), kitWith(KIT_SCENES))), ['screenshot-2-kitplay.png', 'screenshot-3-kitmode.png']);
  assert.deepEqual(sceneNames('my-game', sourceFor(config(), kitWith({}))), ['screenshot-2-play.png', 'screenshot-3-later.png']);
  assert.deepEqual(sceneNames('other', sourceFor({ slug: 'other' }, kitWith(KIT_SCENES))), ['screenshot-2-play.png', 'screenshot-3-later.png'], 'a kit table is per slug; a config with no itch section still works');
});

test('the shots carry steps and captions; a single shot and a long list both work', () => {
  const shots = shotsFor('my-game', sourceFor(config(MINE), kit));
  assert.equal(shots[1].caption, 'Mid-fight');
  assert.deepEqual(shots[2].steps, MINE[2].steps);
  assert.equal(shotsFor('x', { screenshots: [MINE[0]], buttons: BUTTONS }).length, 1);
  const many = Array.from({ length: 8 }, (_, i) => ({ name: `s${i}`, steps: [['wait', i]] }));
  assert.equal(shotsFor('x', { screenshots: many }).length, 8);
});

test('validation: only the tuple SHAPE in the SDK; button names against the kit\'s buttons, and only when given', () => {
  const bad = (steps, buttons) => validateShots([{ name: 'a', steps }], { buttons }).join('|');
  assert.match(bad([['wait']]), /\["wait", frames\]/);
  assert.match(bad([['wait', -1]]), /\["wait", frames\]/);
  assert.match(bad([['tap', 'a', 6]]), /\["tap", button, holdFrames, framesAfter\]/);
  assert.match(bad([['jump', 'a']]), /unknown step "jump"/);
  assert.match(bad(['wait']), /step 1/);
  assert.equal(bad([['hold', 'warp']]), '', 'with no buttons given, the SDK knows no button names');
  assert.match(bad([['hold', 'warp']], BUTTONS), /unknown button "warp", expected one of up, down/);
  assert.match(bad([['tap', 'warp', 6, 6]], BUTTONS), /unknown button "warp"/);
  assert.match(validateShots([{ name: 'a.png', steps: [] }, { name: 'a.png', steps: [] }]).join('|'), /used twice/);
  assert.match(validateShots([{ name: 'a b', steps: [] }]).join('|'), /name must be/);
  assert.match(validateShots([{ name: 'a', steps: [], caption: 3 }]).join('|'), /caption must be text/);
  assert.throws(() => shotsFor('x', { screenshots: [{ name: 'a', steps: [['hold', 'warp']] }], buttons: BUTTONS }), (e) => e instanceof ScreenshotError && /shot 1, step 1/.test(e.message));
});

test('the listing: captions fill the table rows, an extra shot gets its own row, the default keeps the placeholders', () => {
  const template = fs.readFileSync(ITCH_LISTING_TEMPLATE, 'utf8');
  const text = fillTemplate(template, config(MINE), kit);
  assert.match(text, /\| 2 \| `screenshot-2-menu\.png` \| The title menu \|/);
  assert.match(text, /\| 3 \| `screenshot-3-fight\.png` \| Mid-fight \|/);
  assert.match(text, /\| 4 \| `screenshot-4-later\.png` \| Much later \|/);
  const plain = fillTemplate(template, config(), kitWith({}));
  assert.match(plain, /\| 2 \| `screenshot-2-play\.png` \| <what the second picture shows> \|/);
  assert.doesNotMatch(plain, /\| 4 \|/);
});

test('the release output set owns the configured screenshot names, not the default ones', () => {
  const root = path.join(scratch, 'not-written');
  const set = ownOutputs({ root, config: { ...kit.schema.defaultsObject(), ...config(MINE) }, kit, dist: path.join(root, 'dist') });
  for (const n of ['screenshot-2-menu.png', 'screenshot-3-fight.png', 'screenshot-4-later.png']) assert.ok(set.pageKit.has(`itch-io/${n}`), n);
  assert.ok(!set.pageKit.has('itch-io/screenshot-2-play.png'), 'the default names are another game\'s now');
});

test('itch images: the configured shots are what the browser takes, they differ, and the Menu button is not in them', async () => {
  const b = spawnSync(process.execPath, [CLI, 'build', 'single'], { cwd: copy.dir, encoding: 'utf8' });
  assert.equal(b.status, 0, b.stdout + b.stderr);
  const singleFile = path.join(copy.dir, 'itch-io-kit/dist/single-file/fixture-demo.html');
  const favicon = path.join(scratch, 'favicon.png');
  fs.writeFileSync(favicon, 'x');
  try {
    const run = (screenshots) => renderImages({ root: copy.dir, config: { slug: 'x', title: 'X', display: {}, itch: { screenshots } }, kit, chromium, singleFile, faviconFile: favicon });
    const mine = await run(MINE);
    assert.deepEqual(mine.problems, []);
    assert.deepEqual(mine.images.map((i) => i.name).slice(0, 4), ['screenshot-1-start.png', 'screenshot-2-menu.png', 'screenshot-3-fight.png', 'screenshot-4-later.png']);
    const bytes = mine.images.slice(1, 4).map((i) => Buffer.from(i.bytes).toString('base64'));
    assert.equal(new Set(bytes).size, 3, 'three different steps give three different pictures');
    const dflt = await run([]);
    assert.deepEqual(dflt.images.map((i) => i.name).slice(0, 3), ['screenshot-1-start.png', 'screenshot-2-play.png', 'screenshot-3-later.png'], 'no config shots: the default scene, no kit edit needed');
    // N7: the Menu button is hidden in the shot (the same steps with it shown is a different picture)
    const probe = await chromium.launch();
    try {
      const page = await probe.newPage({ viewport: { width: 1920, height: 1080 } });
      await page.goto(`file://${singleFile}`);
      await page.evaluate(() => { window.__consoleKit.advanceFrame(0); window.__consoleKit.startGame(); });
      await page.waitForFunction(() => window.__consoleKit.screen().name === 'game');
      assert.ok(await page.getByTestId('overlay-menu').isVisible(), 'the Menu button is on the page');
      const shown = await page.screenshot({ clip: { x: 0, y: 0, width: 1920, height: 200 } });
      await page.addStyleTag({ content: '[data-testid="overlay-menu"] { visibility: hidden; }' });
      assert.notDeepEqual(Buffer.from(shown), Buffer.from(await page.screenshot({ clip: { x: 0, y: 0, width: 1920, height: 200 } })), 'hiding it changes the picture, so the style does something');
    } finally { await probe.close(); }
  } finally { /* the scratch folder goes in after() */ }
});

test('rom check presses: the game\'s verify.romCheck.presses (cfg) beats the kit and the SDK; env beats the file; --presses beats all', () => {
  // a game folder with no legacy build-config.json: with one, a project itch-io-kit.cfg beside it is the both-files error (rom-check.test.mjs)
  const game = path.join(scratch, 'plain-game');
  fs.mkdirSync(game, { recursive: true });
  fs.copyFileSync(path.join(copy.dir, 'example/game.fix'), path.join(game, 'game.fix'));
  const run = (args, env = {}) => spawnSync(process.execPath, [CLI, 'rom', 'check', '--game', game, '--out', path.join(scratch, 'romcheck'), ...args], { cwd: copy.dir, encoding: 'utf8', env: { ...process.env, ...env } });
  const cfg = path.join(copy.dir, 'itch-io-kit.cfg');
  const line = (r) => (r.stdout.match(/^presses .*$/m) ?? [''])[0];
  try {
    assert.match(line(run([])), /^presses +start@\d+/, 'the kit/SDK default');
    fs.writeFileSync(cfg, JSON.stringify({ verify: { romCheck: { presses: 'a@33' } } }));
    const viaFile = run([]);
    assert.equal(viaFile.status, 0, viaFile.stdout + viaFile.stderr);
    assert.match(line(viaFile), /^presses +a@33 /);
    assert.match(line(run([], { ITCH_IO_KIT_VERIFY_ROM_CHECK_PRESSES: 'b@44' })), /^presses +b@44 /);
    assert.match(line(run(['--presses', 'up@55'])), /^presses +up@55 /);
  } finally { /* the cfg is in the fixture copy, which copy.cleanup() removes in after() */ }
});
