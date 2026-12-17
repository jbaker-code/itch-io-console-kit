/**
 * game-folder.test.mjs — src/build/game-folder.mjs: resolveGameFolder's game/ vs example/ vs --game, and
 * listGameFolder over the fixture folders (good, no-rom, two-roms, reserved-name, placeholder-text), plus a
 * check that every name in the pickup table lands in its role (the kit's own game/README.md table check stays with the kit).
 * Scratch folders under os.tmpdir()/itch-io-console-kit/t1-02/.
 * Run: node --test src/tests/unit/game-folder.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pickupFor, reservedFor, IGNORED_NAMES, GameFolderError, resolveGameFolder as resolve, listGameFolder as list } from '../../build/game-folder.mjs';
import { fixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const kit = await fixtureKit();
const resolveGameFolder = (o) => resolve({ ...o, kit });
const listGameFolder = (dir, o = {}) => list(dir, { ...o, kit });
const PICKUP = pickupFor(kit);
const RESERVED = reservedFor(kit);
const FIX = path.resolve(import.meta.dirname, '../fixtures');


// scratch this file made, removed afterwards (only paths inside os.tmpdir())
const made = [];
after(() => {
  for (const d of made) if (d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(d, { recursive: true, force: true });
});

let n = 0;
function folder(files) {
  const dir = path.join(scratchRoot(SDK_ROOT), 't1-02', `folder-${process.pid}-${n++}`);
  fs.mkdirSync(dir, { recursive: true });
  made.push(dir);
  for (const [f, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), body);
  }
  return dir;
}

function problems(dir, opts) {
  try { listGameFolder(dir, opts); } catch (err) {
    assert.ok(err instanceof GameFolderError, err.message);
    return err.problems.map((p) => p.code);
  }
  assert.fail(`${dir} listed without an error`);
}

test('good: every role picked, pass-through and ignored files sorted', () => {
  const l = listGameFolder(path.join(FIX, 'good'));
  assert.equal(l.rom, 'game.fix');
  assert.equal(l.config, 'build-config.json');
  assert.equal(l.privacy, 'privacy-policy.txt');
  assert.equal(l.about, 'about.md');
  assert.equal(l.icon, 'icon.svg');
  assert.deepEqual(l.passThrough, ['LICENSE.txt', 'extras/manual.txt']);
  assert.deepEqual(l.ignored.map((i) => i.file).sort(), ['.gitkeep', '.hidden-notes', 'README.md']);
});

test('no-rom: an error saying the folder needs a ROM', () => {
  assert.deepEqual(problems(path.join(FIX, 'no-rom')), ['no-rom']);
  assert.throws(() => listGameFolder(path.join(FIX, 'no-rom')), /no \.fix file/);
});

test('two-roms: an error naming both, unless rom picks one', () => {
  assert.deepEqual(problems(path.join(FIX, 'two-roms')), ['two-roms']);
  assert.throws(() => listGameFolder(path.join(FIX, 'two-roms')), /first\.fix, second\.fix.*set "rom"/);
  const l = listGameFolder(path.join(FIX, 'two-roms'), { rom: 'second.fix' });
  assert.equal(l.rom, 'second.fix');
  assert.deepEqual(l.ignored, [{ file: 'first.fix', reason: 'another ROM, not the one picked' }]);
  assert.deepEqual(l.passThrough, []);
});

test('rom is read from build-config.json when not passed, and must exist', () => {
  const dir = folder({ 'a.fix': '', 'b.fix': '', 'build-config.json': '{"rom":"a.fix"}' });
  assert.equal(listGameFolder(dir).rom, 'a.fix');
  assert.deepEqual(problems(dir, { rom: 'c.fix' }), ['rom-missing']);
});

test('reserved-name: README.txt and index.html are both refused, and the error carries the partial listing', () => {
  assert.deepEqual(problems(path.join(FIX, 'reserved-name')).sort(), ['reserved', 'reserved']);
  try { listGameFolder(path.join(FIX, 'reserved-name')); } catch (err) {
    assert.match(err.message, /README\.txt is a reserved name/);
    assert.match(err.message, /index\.html is a reserved name/);
    assert.equal(err.listing.rom, 'game.fix');
  }
  assert.deepEqual(problems(folder({ 'g.fix': '', 'Readme.TXT': '' })), ['reserved']);
});

test('placeholder-text: listed normally (placeholders are the doctor\'s check)', () => {
  const l = listGameFolder(path.join(FIX, 'placeholder-text'));
  assert.equal(l.privacy, 'privacy-policy.txt');
  assert.equal(l.about, 'about.md');
  assert.equal(l.config, null);
  assert.equal(l.icon, null);
});

test('two privacy policies are an error', () => {
  assert.deepEqual(problems(folder({ 'g.fix': '', 'privacy-policy.txt': '', 'privacy-policy.md': '' })), ['two-privacy']);
});

test('icon.png beside icon.svg is fine: the PNG is the icon, the SVG is its source and is not shipped (either order of discovery)', () => {
  const l = listGameFolder(folder({ 'g.fix': '', 'icon.png': '', 'icon.svg': '' }));
  assert.equal(l.icon, 'icon.png');
  assert.deepEqual(l.ignored, [{ file: 'icon.svg', reason: 'the source icon.png was rendered from, not shipped' }]);
  assert.deepEqual(l.passThrough, []);
  const upper = listGameFolder(folder({ 'g.fix': '', 'ICON.SVG': '', 'Icon.Png': '' }));
  assert.equal(upper.icon, 'Icon.Png');
  assert.deepEqual(upper.ignored.map((i) => i.file), ['ICON.SVG']);
});

test('hidden files are ignored at any depth; .FIX and ICON.PNG match case-insensitively', () => {
  const l = listGameFolder(folder({ 'GAME.FIX': '', 'ICON.PNG': '', 'sub/.DS_Store': '', '.git/x': '', 'sub/a.txt': '' }));
  assert.equal(l.rom, 'GAME.FIX');
  assert.equal(l.icon, 'ICON.PNG');
  assert.deepEqual(l.passThrough, ['sub/a.txt']);
  assert.deepEqual(l.ignored.map((i) => i.file).sort(), ['.git', 'sub/.DS_Store']);
});

test('resolveGameFolder: --game wins, else game/ with a .fix, else the (empty) game folder; never example/', () => {
  const root = folder({ 'example/game.fix': '', 'itch-io-kit/game/README.md': '' });
  assert.deepEqual(resolveGameFolder({ cwd: root }), { dir: path.join(root, 'itch-io-kit/game'), source: 'game' }, 'an empty game folder does not silently build example/ (M8: the sample verb does that)');
  fs.writeFileSync(path.join(root, 'itch-io-kit/game', '.hidden.fix'), '');
  assert.equal(resolveGameFolder({ cwd: root }).dir, path.join(root, 'itch-io-kit/game'), 'a hidden .fix does not count');
  fs.writeFileSync(path.join(root, 'itch-io-kit/game', 'mine.fix'), '');
  assert.deepEqual(resolveGameFolder({ cwd: root }), { dir: path.join(root, 'itch-io-kit/game'), source: 'game' });
  assert.deepEqual(resolveGameFolder({ cwd: root, game: 'example' }), { dir: path.join(root, 'example'), source: 'flag' });
  const elsewhere = folder({});
  assert.deepEqual(resolveGameFolder({ cwd: elsewhere, root, game: '.' }), { dir: elsewhere, source: 'flag' });
  assert.throws(() => resolveGameFolder({ cwd: root, game: 'nope' }), /--game nope: no such folder/);
  const noGameDir = folder({ 'example/x.fix': '' });
  assert.deepEqual(resolveGameFolder({ cwd: noGameDir }), { dir: path.join(noGameDir, 'itch-io-kit/game'), source: 'game' }, 'no game folder at all: still not example/');
});

// The pickup table is the contract with the user (a kit's game/README.md prints it): every name must land in
// its role, and every ignored or reserved name must behave as listed. The kit checks its README against PICKUP.
test('every pickup name lands in its role; ignored and reserved names behave as listed', () => {
  assert.deepEqual(PICKUP.find((r) => r.role === 'rom').names, ['*.fix'], 'the ROM row names the kit\'s extension');
  for (const rule of PICKUP) {
    for (const name of rule.names) {
      const file = name === '*.fix' ? 'x.fix' : name;
      const l = listGameFolder(folder({ 'g.fix': '', [file]: 'x' }), { rom: 'g.fix' });
      if (rule.role === 'rom') assert.deepEqual(l.ignored.map((i) => i.file), ['x.fix']);
      else assert.equal(l[rule.role], file, `${file} → ${rule.role}`);
    }
  }
  assert.deepEqual(listGameFolder(folder({ 'g.fix': '', 'LICENSE.txt': '' })).passThrough, ['LICENSE.txt']);
  for (const name of IGNORED_NAMES) {
    assert.ok(listGameFolder(folder({ 'g.fix': '', [name]: '' })).ignored.some((i) => i.file === name), `${name} not ignored`);
  }
  for (const name of RESERVED) assert.deepEqual(problems(folder({ 'g.fix': '', [name]: '' })), ['reserved']);
  assert.ok(RESERVED.includes('LICENSE.fakecore.txt'), 'the emulator\'s licence name comes from kit.emulator.licenceName');
});

test('rom in build-config.json matches case-insensitively, like the other names', () => {
  const dir = folder({ 'Game.fix': '', 'b.fix': '', 'build-config.json': '{"rom":"game.FIX"}' });
  assert.equal(listGameFolder(dir).rom, 'Game.fix');
});
