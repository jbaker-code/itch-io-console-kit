/**
 * config.test.mjs — src/build/config.mjs: loadConfig's defaults, targets overlay, versions, and every error
 * case (bad value, unknown key, unknown target…), against fixtures and small folders written under
 * os.tmpdir()/itch-io-console-kit/t1-02/.
 * Run: node --test src/tests/unit/config.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ConfigError, configFor, slugify } from '../../build/config.mjs';
import { fixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

// The engine is bound to the fixture console's schema (seven buttons, '3:2' and '16:9', `.fix` ROMs).
const kit = await fixtureKit();
const { loadConfig, validateConfig, serializeConfig, orderLikeSchema, setKey, getKey, parseValue, diffConfigs } = configFor(kit);
const { defaultsObject } = kit.schema;

const FIX = path.join(FIXTURE_DIR, '..');
const KIT_ROOT = FIXTURE_DIR;
const PKG_VERSION = JSON.parse(fs.readFileSync(path.join(KIT_ROOT, 'package.json'), 'utf8')).version;


// scratch this file made, removed afterwards (only paths inside os.tmpdir())
const made = [];
after(() => {
  for (const d of made) if (d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(d, { recursive: true, force: true });
});

let n = 0;
function folder(config, files = { 'game.fix': '' }) {
  const dir = path.join(scratchRoot(SDK_ROOT), 't1-02', `config-${process.pid}-${n++}`);
  fs.mkdirSync(dir, { recursive: true });
  made.push(dir);
  for (const [f, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), body);
  if (config !== undefined) fs.writeFileSync(path.join(dir, 'build-config.json'), typeof config === 'string' ? config : JSON.stringify(config));
  return dir;
}

function rejects(dir, opts, { key, value, expected }) {
  assert.throws(() => loadConfig(dir, { harnessRoot: KIT_ROOT, ...opts }), (err) => {
    assert.ok(err instanceof ConfigError, `${err.name}: ${err.message}`);
    if (key) { assert.equal(err.key, key); assert.ok(err.message.includes(key), err.message); }
    if (value !== undefined) assert.ok(err.message.includes(JSON.stringify(value)), `value ${JSON.stringify(value)} not in: ${err.message}`);
    if (expected) assert.match(err.message, expected);
    return true;
  });
}

test('the good fixture loads: its values, the defaults for the rest, both versions', () => {
  const r = loadConfig(path.join(FIX, 'good'), { harnessRoot: KIT_ROOT });
  assert.equal(r.exists, true);
  assert.equal(r.config.title, 'Fixture Game');
  assert.equal(r.config.display.aspect, '16:9');
  assert.equal(r.config.display.scaling, 'integer');           // default
  assert.equal(r.config.keymap.player1.a, 'KeyK');
  assert.equal(r.config.keymap.player1.up, 'ArrowUp');          // default beside an override
  assert.equal(r.config.features.gamepad, true);
  assert.equal(r.config.features.startScreen, true);
  assert.equal(r.gameVersion, '2.3.4');
  assert.equal(r.harnessVersion, PKG_VERSION);
  assert.equal(r.config.shareUrl, 'https://fixture.itch.io/fixture-game');
});

test('the harness version is package.json\'s, the game version is the config\'s, independently', () => {
  const harness = folder(undefined, {});
  fs.writeFileSync(path.join(harness, 'package.json'), '{"version":"9.8.7"}');
  const r = loadConfig(path.join(FIX, 'good'), { harnessRoot: harness });
  assert.equal(r.harnessVersion, '9.8.7');
  assert.equal(r.gameVersion, '2.3.4');
});

test('targets.<name> is laid over the config; the base is untouched without --target', () => {
  const r = loadConfig(path.join(FIX, 'good'), { target: 'appstore', harnessRoot: KIT_ROOT });
  assert.equal(r.config.shareUrl, 'https://apps.apple.com/app/fixture');
  assert.equal(r.config.features.fullscreenButton, false);
  assert.equal(r.config.features.gamepad, true);
  assert.equal(r.target, 'appstore');
  assert.equal(loadConfig(path.join(FIX, 'good'), { harnessRoot: KIT_ROOT }).config.features.fullscreenButton, true);
});

test('an unknown target name is an error naming it and the known targets', () => {
  rejects(path.join(FIX, 'good'), { target: 'nope' }, { expected: /unknown build target "nope" \(known: appstore\)/ });
  assert.throws(() => loadConfig(path.join(FIX, 'good'), { target: 'nope', harnessRoot: KIT_ROOT }), (e) => e.key === 'targets' && e.value === 'nope');
  rejects(folder({}), { target: 'itch' }, { expected: /unknown build target "itch" \(build-config\.json has no targets\)/ });
});

test('no build-config.json: all defaults, title and slug from the ROM file name', () => {
  const r = loadConfig(folder(undefined, { 'My Cool Game.fix': '' }), { harnessRoot: KIT_ROOT });
  assert.equal(r.exists, false);
  assert.equal(r.config.title, 'My Cool Game');
  assert.equal(r.config.slug, 'my-cool-game');
  assert.equal(r.config.version, '0.1.0');
  assert.equal(r.gameVersion, '0.1.0');
});

test('a bad value: the error names the key, the value and what was expected', () => {
  rejects(folder({ display: { aspect: '4:3' } }), {}, { key: 'display.aspect', value: '4:3', expected: /expected one of "3:2", "16:9"/ });
  rejects(folder({ version: '1.0' }), {}, { key: 'version', value: '1.0', expected: /expected a semver version/ });
  rejects(folder({ slug: 'Big Game' }), {}, { key: 'slug', value: 'Big Game', expected: /kebab-case/ });
  rejects(folder({ features: { gamepad: 'yes' } }), {}, { key: 'features.gamepad', value: 'yes', expected: /true or false/ });
  rejects(folder({ keymap: { player1: { a: 'x' } } }), {}, { key: 'keymap.player1.a', value: 'x', expected: /KeyboardEvent\.code/ });
  rejects(folder({ names: { desktopZip: '{slug}-{build}.zip' } }), {}, { key: 'names.desktopZip', expected: /only \{slug\}/ });
});

test('an unknown key is an error, at the top or nested, with a suggestion when one fits', () => {
  rejects(folder({ colour: 'red' }), {}, { key: 'colour', expected: /unknown key "colour"/ });
  rejects(folder({ display: { aspectRatio: '16:9' } }), {}, { key: 'display.aspectRatio', expected: /unknown key "display\.aspectRatio"/ });
  rejects(folder({ features: { Gamepad: true } }), {}, { expected: /did you mean "features\.gamepad"\?/ });
});

test('a container that is not an object, bad JSON, a non-object file', () => {
  rejects(folder({ display: '16:9' }), {}, { key: 'display', value: '16:9', expected: /expected an object/ });
  rejects(folder('{ "title": "x", }'), {}, { expected: /not valid JSON/ });
  rejects(folder('[]'), {}, { expected: /expected a JSON object/ });
});

test('target overrides are checked like the file: bad value, unknown key, a nested targets', () => {
  rejects(folder({ targets: { web: { display: { aspect: 'wide' } } } }), {}, { key: 'targets.web.display.aspect', value: 'wide' });
  rejects(folder({ targets: { web: { bogus: 1 } } }), {}, { key: 'targets.web.bogus', expected: /unknown key/ });
  rejects(folder({ targets: { web: { targets: {} } } }), {}, { key: 'targets.web.targets', expected: /unknown key/ });
  rejects(folder({ targets: { web: 'x' } }), {}, { key: 'targets', expected: /each target to be an object/ });
});

test('rom must name a ROM (the kit\'s extension) that is in the folder', () => {
  rejects(folder({ rom: 'other.fix' }), {}, { key: 'rom', value: 'other.fix', expected: /found: game\.fix/ });
  rejects(folder({ rom: 'game.nes' }, { 'game.nes': '', 'game.fix': '' }), {}, { key: 'rom', value: 'game.nes', expected: /a \.fix file/ });
  const r = loadConfig(folder({ rom: 'b.fix' }, { 'a.fix': '', 'b.fix': '' }), { harnessRoot: KIT_ROOT });
  assert.equal(r.config.rom, 'b.fix');
  assert.equal(r.config.title, 'b');
});

test('a key used twice in the key map is an error', () => {
  rejects(folder({ keymap: { pause: 'Enter' } }), {}, { key: 'keymap.pause', expected: /already used by keymap\.player1\.start/ });
});

test('every problem is collected, the error lists the rest', () => {
  const problems = validateConfig({ version: 'x', slug: 'A B', nope: 1 });
  assert.deepEqual(problems.map((p) => p.key).sort(), ['nope', 'slug', 'version']);
  assert.throws(() => loadConfig(folder({ version: 'x', nope: 1 }), { harnessRoot: KIT_ROOT }), /and 1 more/);
});

test('placeholders load clean (the doctor warns about them, the loader does not)', () => {
  const r = loadConfig(folder({}), { harnessRoot: KIT_ROOT });
  assert.equal(r.config.contactEmail, '<contact-email>');
});

test('the fixture console\'s example/build-config.json loads clean', () => {
  const r = loadConfig(path.join(KIT_ROOT, 'example'), { harnessRoot: KIT_ROOT });
  assert.equal(r.exists, true);
  assert.equal(r.config.title, 'Fixture Demo');
  assert.equal(r.config.slug, 'fixture-demo');
  assert.equal(r.gameVersion, '1.0.0');
  assert.equal(r.config.copyright, 'Copyright 2026, Fixture Maker.');
});

test('serializeConfig writes keys in schema order and keeps a sparse file sparse', () => {
  const text = serializeConfig({ features: { gamepad: true }, version: '1.0.0', display: { scaling: 'fit', aspect: '16:9' }, title: 'T' });
  assert.equal(text, '{\n  "title": "T",\n  "version": "1.0.0",\n  "display": {\n    "aspect": "16:9",\n    "scaling": "fit"\n  },\n  "features": {\n    "gamepad": true\n  }\n}\n');
  assert.deepEqual(Object.keys(orderLikeSchema({ targets: { b: { version: '1.0.0', title: 'x' } } }).targets.b), ['title', 'version']);
});

test('setKey / getKey / parseValue round trip, and setKey refuses bad input', () => {
  let raw = setKey({}, 'features.gamepad', parseValue('features.gamepad', 'true'));
  raw = setKey(raw, 'keymap.player1.a', 'KeyL');
  assert.equal(getKey(raw, 'features.gamepad'), true);
  assert.equal(getKey(raw, 'keymap.player1.a'), 'KeyL');
  assert.equal(getKey(raw, 'keymap.player1.b'), undefined);
  assert.throws(() => setKey(raw, 'display.aspect', '1:1'), /display\.aspect is "1:1", expected one of "3:2", "16:9"/);
  assert.throws(() => setKey(raw, 'nope', 1), /unknown key "nope"/);
  assert.deepEqual(diffConfigs({}, raw).map((c) => c.key), ['keymap.player1.a', 'features.gamepad']);
});

test('loadConfig needs the kit root: it is never guessed', () => {
  assert.throws(() => loadConfig(path.join(FIX, 'good')), /needs the kit root/);
});

test('slugify', () => {
  assert.equal(slugify('One Hundred Squares!'), 'one-hundred-squares');
  assert.equal(slugify('Café  Démon'), 'cafe-demon');
  assert.equal(slugify('***'), 'game');
});

test('defaults serialise to a config that validates', () => {
  assert.deepEqual(validateConfig(JSON.parse(serializeConfig(defaultsObject()))), []);
});

test('prototype member names are unknown keys, not crashes', () => {
  for (const key of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
    assert.throws(() => parseValue(key, '1'), (err) => err instanceof ConfigError && /unknown key/.test(err.message), key);
    assert.throws(() => setKey({}, key, 1), (err) => err instanceof ConfigError && /unknown key/.test(err.message), key);
  }
});

test('rom in build-config.json matches the file name case-insensitively', () => {
  const dir = folder({ rom: 'Game.FIX' }, { 'game.fix': '' });
  assert.equal(loadConfig(dir, { harnessRoot: KIT_ROOT }).config.rom, 'Game.FIX');
});

test('a leading-underscore key (init\'s _comment) is ignored by validation and kept by serializeConfig, so `config set` works on an init file', () => {
  const raw = { _comment: 'a note', title: 'A' };
  assert.deepEqual(validateConfig(raw), []);
  const after = setKey(raw, 'title', 'B');
  assert.deepEqual(validateConfig(after), []);
  const out = JSON.parse(serializeConfig(after));
  assert.equal(out._comment, 'a note');
  assert.equal(out.title, 'B');
  assert.equal(Object.keys(out)[0], '_comment');
  assert.ok(validateConfig({ nonsense: 1 }).length > 0, 'a real unknown key is still an error');
});
