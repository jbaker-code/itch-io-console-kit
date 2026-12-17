/**
 * config-cli.test.mjs — the real `config` verbs (init, get, set, schema, docs, walk) and `rom info`, spawned
 * through the fixture bin (the dispatcher factory) against copies of fixtures under os.tmpdir()/itch-io-console-kit/t1-02/. Nothing here
 * writes into the project: every write verb gets --game <tmp> or --out <tmp>.
 * Run: node --test src/tests/unit/config-cli.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { configFor } from '../../build/config.mjs';
import { BANNER } from '../../build/config-guide.mjs';
import { copyFixtureKit, fixtureKit } from '../lib/fixture-kit.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

const kit = await fixtureKit();
const { KEYS, defaultsObject } = kit.schema;
const { serializeConfig, KEYS: ALL_KEYS } = configFor(kit);   // the kit's keys plus the SDK's neutral ones
const FIX = path.join(SDK_ROOT, 'src/tests/fixtures');
const copy = await copyFixtureKit();
const ROOT = copy.dir;   // the scratch kit the CLI runs in: its example/ is the default game folder
const BIN = path.join(ROOT, 'bin/fixture-itch');

function nes(args, { input = '', cwd = ROOT } = {}) {
  const r = spawnSync(process.execPath, [BIN, ...args], { cwd, input, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}


// scratch this file made, removed afterwards (only paths inside os.tmpdir())
const made = [];
after(() => {
  copy.cleanup();
  for (const d of made) if (d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(d, { recursive: true, force: true });
});

let n = 0;
function scratch(name) {
  const dir = path.join(scratchRoot(SDK_ROOT), 't1-02', `${name}-${process.pid}-${n++}`);
  fs.mkdirSync(dir, { recursive: true });
  made.push(dir);
  return dir;
}
// a copy of a fixture folder (small files only)
function copyOf(fixture) {
  const dir = scratch(fixture);
  fs.cpSync(path.join(FIX, fixture), dir, { recursive: true });
  return dir;
}
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

test('config init writes the defaults, then refuses to overwrite', () => {
  const dir = copyOf('placeholder-text');
  const r = nes(['config', 'init', '--game', dir]);
  assert.equal(r.code, 0, r.err);
  const file = path.join(dir, 'build-config.json');
  assert.equal(fs.readFileSync(file, 'utf8'), serializeConfig(defaultsObject()));
  fs.appendFileSync(file, ' ');
  const again = nes(['config', 'init', '--game', dir]);
  assert.equal(again.code, 1);
  assert.match(again.err, /already exists, not overwriting/);
  assert.ok(fs.readFileSync(file, 'utf8').endsWith(' '), 'file was rewritten');
});

test('round trip: init → set → get, keys in schema order', () => {
  const dir = copyOf('placeholder-text');
  assert.equal(nes(['config', 'init', '--game', dir]).code, 0);
  const s = nes(['config', 'set', '--game', dir, 'features.gamepad=true', 'title=Round Trip', 'display.aspect=16:9']);
  assert.equal(s.code, 0, s.err);
  assert.match(s.out, /features\.gamepad: false -> true/);
  assert.equal(nes(['config', 'get', '--game', dir, 'features.gamepad']).out, 'true\n');
  assert.equal(nes(['config', 'get', '--game', dir, 'title']).out, 'Round Trip\n');
  assert.equal(nes(['config', 'get', '--game', dir, 'slug']).out, 'round-trip\n', 'slug derived from the title');
  assert.deepEqual(JSON.parse(nes(['config', 'get', '--game', dir, 'display', '--json']).out), { aspect: '16:9', scaling: 'integer', background: '#000000' });
  const written = fs.readFileSync(path.join(dir, 'build-config.json'), 'utf8');
  assert.equal(written, serializeConfig(JSON.parse(written)), 'not in schema order');
  assert.deepEqual(Object.keys(JSON.parse(written)).slice(0, 3), ['title', 'slug', 'version']);
});

test('config set refuses a bad value or an unknown key, exit 1, file untouched', () => {
  const dir = copyOf('good');
  const file = path.join(dir, 'build-config.json');
  const before = fs.readFileSync(file, 'utf8');
  const bad = nes(['config', 'set', '--game', dir, 'display.scaling=stretch']);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /display\.scaling is "stretch", expected one of "integer", "fit"/);
  const unknown = nes(['config', 'set', '--game', dir, 'colour=red']);
  assert.equal(unknown.code, 1);
  assert.match(unknown.err, /unknown key "colour"/);
  const dup = nes(['config', 'set', '--game', dir, 'keymap.pause=KeyK']);
  assert.equal(dup.code, 1);
  assert.match(dup.err, /already used by keymap\.player1\.a/);
  assert.equal(nes(['config', 'set', '--game', dir, 'nonsense']).code, 2);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
});

test('config set keeps a sparse file sparse and reorders it into schema order', () => {
  const dir = copyOf('good');
  assert.equal(nes(['config', 'set', '--game', dir, 'privacyUpdated=2026-11-30']).code, 0);
  const raw = readJson(path.join(dir, 'build-config.json'));
  assert.deepEqual(Object.keys(raw), ['title', 'slug', 'version', 'shareUrl', 'display', 'keymap', 'features', 'copyright', 'contactEmail', 'privacyUpdated', 'desktop', 'targets']);
  assert.deepEqual(raw.display, { aspect: '16:9' });
});

test('config get: --target overlays, unknown key exit 1, bad target exit 1', () => {
  const good = path.join(FIX, 'good');
  assert.equal(nes(['config', 'get', 'shareUrl', '--game', good, '--target', 'appstore']).out, 'https://apps.apple.com/app/fixture\n');
  const u = nes(['config', 'get', 'nope', '--game', good]);
  assert.equal(u.code, 1);
  assert.match(u.err, /unknown key "nope"/);
  const t = nes(['config', 'get', 'title', '--game', good, '--target', 'web']);
  assert.equal(t.code, 1);
  assert.match(t.err, /unknown build target "web"/);
  assert.equal(nes(['config', 'get', '--game', good]).code, 2);
});

test('config get reads example/ when game/ has no ROM (the folder the build would use)', () => {
  const r = nes(['config', 'get', 'title']);
  assert.equal(r.out, 'Fixture Demo\n', 'no game/ here: the example is the default folder');
});

test('config schema: every key in walk order; --json carries the five fields', () => {
  const plain = nes(['config', 'schema']);
  assert.equal(plain.code, 0);
  const listed = plain.out.split('\n').filter((l) => /^ {2}\S/.test(l)).map((l) => l.trim().split(/\s+/)[0]);
  assert.deepEqual(listed, ALL_KEYS.map((e) => e.key));
  assert.deepEqual(ALL_KEYS.slice(0, KEYS.length).map((e) => e.key), KEYS.map((e) => e.key), 'the kit\'s keys come first, in the kit\'s order');
  const json = JSON.parse(nes(['config', 'schema', '--json']).out);
  assert.deepEqual(json.map((e) => e.key), ALL_KEYS.map((e) => e.key));
  for (const e of json) assert.deepEqual(Object.keys(e), ['key', 'section', 'type', 'default', 'description']);
});

test('config docs: byte-identical on a second run, a banner, every key, the worked example (a kit checks its own committed docs/config-guide.md against this output)', () => {
  const out = path.join(scratch('docs'), 'config-guide.md');
  assert.equal(nes(['config', 'docs', '--out', out]).code, 0);
  const first = fs.readFileSync(out);
  const second = nes(['config', 'docs', '--out', out]);
  assert.match(second.out, /^unchanged /);
  assert.ok(first.equals(fs.readFileSync(out)));
  const text = first.toString('utf8');
  assert.ok(text.startsWith(`${BANNER}\n`));
  for (const e of KEYS) assert.ok(text.includes(`| \`${e.key}\` |`), `${e.key} missing from the guide`);
  assert.ok(text.includes('"title": "Fixture Demo"'), 'worked example missing');
  assert.match(text, /^# fixture-itch — Config Guide$/m, 'the guide names the kit\'s command');
  assert.match(text, /`fixture-itch config set <key>=<value>`/);
  assert.match(text, /^Every setting the kit reads from `itch-io-kit\.cfg`\./m, 'the guide opens on itch-io-kit.cfg, not the legacy file');
  assert.match(text, /`~\/\.itch-io-kit\/`/);
  assert.doesNotMatch(text, /reads from a game's `build-config\.json`/);
});

test('config walk (piped): asks every key in walk order on a new file, validates, writes in schema order', () => {
  const dir = copyOf('placeholder-text');
  // title, slug, version, shareUrl(keep), rom(keep), aspect, scaling: bad then good, rest: end of input
  const r = nes(['config', 'walk', '--game', dir], { input: 'Walked\nwalked\n2.0.0\n\n\n16:9\nstretch\nfit\n' });
  assert.equal(r.code, 0, r.err);
  const asked = r.out.split('\n').filter((l) => /^\S+ {2}\[/.test(l)).map((l) => l.split(' ')[0]);
  assert.deepEqual(asked, ['title', 'slug', 'version', 'shareUrl', 'rom', 'display.aspect', 'display.scaling', 'display.scaling', 'display.background']);
  assert.match(r.out, /display\.scaling is "stretch", expected one of "integer", "fit"/);
  const file = path.join(dir, 'build-config.json');
  const raw = readJson(file);
  assert.equal(raw.title, 'Walked');
  assert.equal(raw.version, '2.0.0');
  assert.deepEqual(raw.display, { aspect: '16:9', scaling: 'fit', background: '#000000' });
  assert.equal(fs.readFileSync(file, 'utf8'), serializeConfig(raw));
});

test('config walk --all goes through every key; ? prints help; q saves and stops', () => {
  const dir = copyOf('good');
  const r = nes(['config', '--game', dir, '--all'], { input: `${'\n'.repeat(KEYS.length - 1)}\n` });
  assert.equal(r.code, 0, r.err);
  const asked = r.out.split('\n').filter((l) => /^\S+ {2}\[/.test(l)).map((l) => l.split(' ')[0]);
  assert.deepEqual(asked, KEYS.map((e) => e.key));
  assert.match(r.out, /no changes/);
  const q = nes(['config', 'walk', '--game', dir, '--all'], { input: '?\nNew Name\nq\n' });
  assert.match(q.out, /Type: string\|null/);
  assert.equal(readJson(path.join(dir, 'build-config.json')).title, 'New Name');
  assert.equal(readJson(path.join(dir, 'build-config.json')).slug, 'fixture-game');
});

test('config walk without --all asks only flagged settings (placeholders, bad values)', () => {
  const dir = copyOf('placeholder-text');
  fs.writeFileSync(path.join(dir, 'build-config.json'), JSON.stringify({ title: 'T', copyright: 'Copyright 2026, Me.', contactEmail: 'me@example.com' }));
  const r = nes(['config', 'walk', '--game', dir], { input: 'https://me.itch.io/t\n' });
  assert.equal(r.code, 0, r.err);
  const asked = r.out.split('\n').filter((l) => /^\S+ {2}\[/.test(l)).map((l) => l.split(' ')[0]);
  assert.deepEqual(asked, ['shareUrl']);
  assert.equal(readJson(path.join(dir, 'build-config.json')).shareUrl, 'https://me.itch.io/t');
  const again = nes(['config', 'walk', '--game', dir], { input: '' });
  assert.match(again.out, /nothing flagged; run with --all/);
});

test('npm run config -- --set / --get forms work through walk', () => {
  const dir = copyOf('good');
  assert.equal(nes(['config', '--set', 'features.saveStates=on', '--game', dir]).code, 0);
  assert.equal(nes(['config', '--get', 'features.saveStates', '--game', dir]).out, 'true\n');
  assert.equal(nes(['config', '--bogus']).code, 2);
});

test('rom info: the example ROM, a given file, --json, a bad header, no ROM', () => {
  const ex = nes(['rom', 'info', 'example/game.fix']);
  assert.equal(ex.code, 0, ex.err);
  assert.match(ex.out, /^header {4}FIXT, 16 bytes payload, Banked, seed 7$/m);
  assert.match(ex.out, /^cart type 2 \(Banked\)$/m, 'the kit\'s own word for the variant');
  assert.match(ex.out, /^size {6}23 bytes, matches the header$/m);
  const j = JSON.parse(nes(['rom', 'info', '--json', '--game', path.join(FIX, 'good')]).out);
  assert.deepEqual([j.file.endsWith('good/game.fix'), j.cartType, j.payloadSize, j.fileSize], [true, 1, 16, 23]);
  const bad = nes(['rom', 'info', '--game', path.join(FIX, 'bad-header')]);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /not a FIXT file/);
  const none = nes(['rom', 'info', '--game', path.join(FIX, 'no-rom')]);
  assert.equal(none.code, 1);
  assert.match(none.err, /no \.fix file/);
  const reserved = nes(['rom', 'info', '--game', path.join(FIX, 'reserved-name')]);
  assert.equal(reserved.code, 0, 'rom info only needs the ROM');
  assert.equal(nes(['rom', 'info', 'a.fix', 'b.fix']).code, 2);
});

test('config set: prototype member names print the unknown-key error, no crash', () => {
  const dir = copyOf('placeholder-text');
  for (const key of ['toString', 'constructor', '__proto__']) {
    const r = nes(['config', 'set', '--game', dir, `${key}=1`]);
    assert.equal(r.code, 1, key);
    assert.match(r.err, new RegExp(`unknown key "${key}"`));
    assert.doesNotMatch(r.err, /TypeError/);
  }
  assert.equal(fs.existsSync(path.join(dir, 'build-config.json')), false);
});

test('config walk re-asks at once when a key is already in the key map, and keeps the other answers', () => {
  const dir = copyOf('placeholder-text');
  const up = KEYS.findIndex((e) => e.key === 'keymap.player1.up');
  const taken = defaultsObject().keymap.player1.a;
  const input = `${'\n'.repeat(up)}${taken}\nKeyW\nq\n`;
  const r = nes(['config', 'walk', '--game', dir], { input: `Kept Title\n${input.slice(1)}` });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /already used by keymap\.player1\.up/);
  const raw = readJson(path.join(dir, 'build-config.json'));
  assert.equal(raw.title, 'Kept Title');
  assert.equal(raw.keymap.player1.up, 'KeyW');
});

test('config walk on a new file with no answers on stdin exits 1 and writes nothing', () => {
  const dir = copyOf('placeholder-text');
  const r = nes(['config', 'walk', '--game', dir], { input: '' });
  assert.equal(r.code, 1);
  assert.match(r.err, /no answers on stdin/);
  assert.equal(fs.existsSync(path.join(dir, 'build-config.json')), false);
});

test('rom info <file> reads the file it is given, not the default folder ROM', () => {
  const r = nes(['rom', 'info', '--json', path.join(FIX, 'good/game.fix')]);
  assert.equal(r.code, 0, r.err);
  const j = JSON.parse(r.out);
  assert.deepEqual([j.cartType, j.payloadSize, j.fileSize], [1, 16, 23]);
});
