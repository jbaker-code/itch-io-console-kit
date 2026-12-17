/**
 * kit-config.test.mjs — the layered itch-io-kit.cfg resolver (src/build/kit-config.mjs), the SDK base schema, the legacy build-config.json read,
 * the paths.* seam and the `config get / set / where` verbs, on the Fixture Pocket kit. Every project, home folder and build here is a
 * scratch folder under os.tmpdir()/itch-io-console-kit/kit-config/; the CLI runs against a scratch copy of the fixture kit with HOME aimed at scratch.
 * Run: node --test src/tests/unit/kit-config.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deepMerge, resolveRawConfig, resolvePaths, expandPaths, whereResolves, getResolved, setLayer, envNameFor, sdkDefaults, RUNG, CFG_FILE } from '../../build/kit-config.mjs';
import { extendSchema, baseKeys } from '../../build/base-schema.mjs';
import { configFor, ConfigError } from '../../build/config.mjs';
import { resolveGameFolder } from '../../build/game-folder.mjs';
import { planSnapshot } from '../../build/release.mjs';
import { copyFixtureKit, fixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const kit = await fixtureKit();
const schema = extendSchema(kit.schema);
const copy = await copyFixtureKit();
const BIN = path.join(copy.dir, 'bin/fixture-itch');
const BASE = path.join(scratchRoot(SDK_ROOT), 'kit-config');
const made = [];
after(() => {
  copy.cleanup();
  for (const d of made) if (d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(d, { recursive: true, force: true });
});

let n = 0;
function scratch(name) {
  const dir = path.join(BASE, `${name}-${process.pid}-${n++}`);
  fs.mkdirSync(dir, { recursive: true });
  made.push(dir);
  return fs.realpathSync(dir);
}
// a fake project with a fake home: { project, home }
const world = () => ({ project: scratch('project'), home: scratch('home') });
const put = (file, obj) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2)); return file; };
const resolve = (w, extra = {}) => resolveRawConfig({ projectRoot: w.project, homeDir: w.home, env: {}, schema, ...extra });
const where = (w, key, extra = {}) => whereResolves({ key, projectRoot: w.project, homeDir: w.home, env: {}, schema, ...extra });
const files = (w) => ({ user: path.join(w.home, '.itch-io-kit', CFG_FILE), sub: path.join(w.project, 'itch-io-kit', CFG_FILE), project: path.join(w.project, CFG_FILE) });

// ---- deepMerge ----

test('deepMerge: objects merge key by key, scalars and arrays are replaced, comment keys are dropped, the inputs are untouched', () => {
  const base = { a: { x: 1, y: [1, 2], z: { deep: true } }, s: 'base', _comment: 'gone' };
  const over = { a: { y: [9], z: { other: 1 } }, s: null, $comment: 'gone too', extra: 1 };
  const out = deepMerge(base, over);
  assert.deepEqual(out, { a: { x: 1, y: [9], z: { deep: true, other: 1 } }, s: null, extra: 1 });
  assert.deepEqual(base, { a: { x: 1, y: [1, 2], z: { deep: true } }, s: 'base', _comment: 'gone' }, 'base was not changed');
  assert.deepEqual(deepMerge({ a: { b: 1 } }, { a: 5 }), { a: 5 }, 'a type mismatch is replaced');
  assert.deepEqual(deepMerge({ a: 5 }, { a: { b: 1 } }), { a: { b: 1 } });
});

// ---- the five rungs ----

test('five rungs: env > ./itch-io-kit.cfg > ./itch-io-kit/itch-io-kit.cfg > ~/.itch-io-kit/itch-io-kit.cfg > kit defaults > SDK defaults, one key at a time', () => {
  const w = world();
  const f = files(w);
  const key = 'paths.dist';
  const kitDefaults = { paths: { dist: 'kit-dist' } };
  // rung 5: the SDK's own default, then the kit's over it
  assert.deepEqual(where(w, key), { key, found: true, value: '{root}/dist', rung: RUNG.defaults, name: 'sdk defaults', file: where(w, key).file });
  assert.match(where(w, key).file, /kit-config-defaults\.json$/);
  let r = where(w, key, { kitDefaults });
  assert.deepEqual([r.value, r.rung, r.name], ['kit-dist', 5, 'kit defaults']);
  // rung 4
  put(f.user, { paths: { dist: 'user-dist' } });
  r = where(w, key, { kitDefaults });
  assert.deepEqual([r.value, r.rung, r.file], ['user-dist', 4, f.user]);
  // rung 3
  put(f.sub, { paths: { dist: 'sub-dist' } });
  r = where(w, key, { kitDefaults });
  assert.deepEqual([r.value, r.rung, r.file], ['sub-dist', 3, f.sub]);
  // rung 2
  put(f.project, { paths: { dist: 'project-dist' } });
  r = where(w, key, { kitDefaults });
  assert.deepEqual([r.value, r.rung, r.file], ['project-dist', 2, f.project]);
  // rung 1
  r = where(w, key, { kitDefaults, env: { ITCH_IO_KIT_PATHS_DIST: 'env-dist' } });
  assert.deepEqual([r.value, r.rung, r.file], ['env-dist', 1, '(environment)']);
  assert.equal(getResolved({ key, projectRoot: w.project, homeDir: w.home, env: { ITCH_IO_KIT_PATHS_DIST: 'env-dist' }, schema }), 'env-dist');
});

test('a layer that sets one key leaves the rest falling through to the layers below (per-key deep merge)', () => {
  const w = world();
  const f = files(w);
  put(f.user, { paths: { root: './from-user', game: '{root}/g' }, credits: { kit: false } });
  put(f.sub, { credits: { emulator: false } });
  put(f.project, { paths: { dist: './out' } });
  const { raw } = resolve(w);
  assert.deepEqual(raw.paths, { root: './from-user', game: '{root}/g', dist: './out', releases: '{root}/releases' });
  assert.deepEqual(raw.credits, { kit: false, emulator: false, claude: true });
  assert.equal(where(w, 'paths.root').rung, RUNG.user);
  assert.equal(where(w, 'paths.releases').rung, RUNG.defaults);
  assert.equal(where(w, 'credits.kit').rung, RUNG.user);
  assert.equal(where(w, 'credits.emulator').rung, RUNG.subfolder);
  assert.equal(where(w, 'credits.claude').rung, RUNG.defaults);
  assert.deepEqual(where(w, 'credits').value, { kit: false, emulator: false, claude: true }, 'a whole section is the fold of its layers');
});

test('where on a key only the kit schema knows names the schema default; an unknown key is not found', () => {
  const w = world();
  const r = where(w, 'display.aspect');
  assert.deepEqual([r.found, r.value, r.rung, r.name], [true, '3:2', 5, 'kit schema default']);
  put(files(w).project, { display: { aspect: '16:9' } });
  assert.deepEqual([where(w, 'display.aspect').value, where(w, 'display.aspect').rung], ['16:9', 2]);
  assert.equal(where(w, 'no.such.key').found, false);
});

test('files: comment keys are ignored; a bad project or subfolder file is a ConfigError naming it; a bad ~ file is warned about and skipped', () => {
  const w = world();
  const f = files(w);
  put(f.project, '{ "_comment": "hi", "$comment": "x", "paths": { "_comment": "c", "dist": "./c" } }');
  assert.deepEqual(resolve(w).raw.paths.dist, './c');
  assert.equal('_comment' in resolve(w).raw, false);
  put(f.project, '{ nope');
  assert.throws(() => resolve(w), (e) => e instanceof ConfigError && e.message.includes(f.project) && /not valid JSON/.test(e.message));
  put(f.project, {});
  put(f.sub, '[1]');
  assert.throws(() => resolve(w), (e) => e instanceof ConfigError && e.message.includes(f.sub));
  put(f.sub, {});
  put(f.user, '{ broken');
  const warned = [];
  const r = resolve(w, { warn: (m) => warned.push(m) });
  assert.equal(r.raw.paths.root, './itch-io-kit', 'the bad user file was skipped');
  assert.equal(warned.length, 1);
  assert.match(warned[0], new RegExp(f.user.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

// ---- env ----

test('env: ITCH_IO_KIT_<KEY> per known key, camelCase and dots become underscores, typed by the schema; unknown variables are ignored', () => {
  assert.equal(envNameFor('paths.dist'), 'ITCH_IO_KIT_PATHS_DIST');
  assert.equal(envNameFor('contactEmail'), 'ITCH_IO_KIT_CONTACT_EMAIL');
  assert.equal(envNameFor('electron.icon'), 'ITCH_IO_KIT_ELECTRON_ICON');
  const w = world();
  const env = {
    ITCH_IO_KIT_CREDITS_CLAUDE: 'false', ITCH_IO_KIT_CONTACT_EMAIL: 'me@example.com', ITCH_IO_KIT_TITLE: '123',
    ITCH_IO_KIT_VERIFY_TITLE_FRAME: '30', ITCH_IO_KIT_NOT_A_KEY: 'x', CONSOLE_KIT_PROJECT: '/elsewhere',
  };
  const { raw } = resolve(w, { env });
  assert.equal(raw.credits.claude, false, 'a boolean key parses');
  assert.equal(raw.contactEmail, 'me@example.com', 'a camelCase key');
  assert.equal(raw.title, '123', 'a string key stays a string');
  assert.equal(raw.verify.titleFrame, 30, 'a number key parses');
  assert.equal(JSON.stringify(raw).includes('elsewhere'), false, 'CONSOLE_KIT_* are not config values');
  assert.equal('not' in raw && 'notAKey' in raw, false);
  assert.equal(where(w, 'credits.claude', { env }).rung, RUNG.env);
});

// ---- legacy build-config.json ----

test('legacy: a build-config.json stands in for the project rung; both files is an error naming both', () => {
  const w = world();
  const legacy = put(path.join(w.project, 'build-config.json'), { title: 'Old Game', paths: { dist: './legacy-dist' } });
  const r = resolve(w, { legacyFiles: [legacy] });
  assert.equal(r.raw.title, 'Old Game');
  assert.deepEqual([r.exists, r.file, r.legacyFile], [true, legacy, legacy]);
  assert.deepEqual([where(w, 'paths.dist', { legacyFiles: [legacy] }).rung, where(w, 'paths.dist', { legacyFiles: [legacy] }).file], [2, legacy]);
  put(files(w).sub, { paths: { dist: './sub' } });
  assert.equal(resolve(w, { legacyFiles: [legacy] }).raw.paths.dist, './legacy-dist', 'the legacy file is the same rung as ./itch-io-kit.cfg, so it beats the subfolder');
  const cfg = put(files(w).project, { title: 'New Game' });
  assert.throws(() => resolve(w, { legacyFiles: [legacy] }), (e) => e instanceof ConfigError && e.message.includes(cfg) && e.message.includes(legacy));
  assert.equal(resolve(w).raw.title, 'New Game', 'without the legacy file in play there is no clash');
});

test('legacy: loadConfig on a game folder with a build-config.json and no itch-io-kit.cfg loads it; with both it throws naming both', () => {
  const w = world();
  const game = path.join(w.project, 'game');
  fs.cpSync(path.join(SDK_ROOT, 'src/tests/fixtures/good'), game, { recursive: true });
  const { loadConfig } = configFor(kit);
  const r = loadConfig(game, { harnessRoot: copy.dir, projectRoot: w.project, env: {}, homeDir: w.home });
  assert.equal(r.config.title, 'Fixture Game');
  assert.equal(r.legacyFile, path.join(game, 'build-config.json'));
  assert.equal(r.exists, true);
  put(files(w).project, { title: 'Wins?' });
  assert.throws(() => loadConfig(game, { harnessRoot: copy.dir, projectRoot: w.project, env: {}, homeDir: w.home }),
    (e) => e instanceof ConfigError && e.message.includes('itch-io-kit.cfg') && e.message.includes('build-config.json'));
  // without projectRoot the old call is exactly the old behaviour: the one file in the folder
  assert.equal(loadConfig(game, { harnessRoot: copy.dir }).config.title, 'Fixture Game');
});

test('loadConfig through the stack: itch-io-kit.cfg overrides game keys, the schema validates the SDK keys too, unknown keys are still refused', () => {
  const w = world();
  const game = path.join(w.project, 'itch-io-kit', 'game');
  fs.mkdirSync(game, { recursive: true });
  fs.copyFileSync(path.join(FIXTURE_DIR, 'example/game.fix'), path.join(game, 'game.fix'));
  const { loadConfig } = configFor(kit);
  const load = () => loadConfig(game, { harnessRoot: copy.dir, projectRoot: w.project, env: {}, homeDir: w.home });
  assert.equal(load().config.title, 'game', 'no file: every default, title from the ROM name');
  assert.deepEqual(load().config.paths, { root: './itch-io-kit', game: '{root}/game', dist: '{root}/dist', releases: '{root}/releases' });
  assert.equal(load().config.shell?.storagePrefix, undefined, 'the storage prefix is a manifest field, not a config key');
  put(files(w).project, { title: 'From The Cfg', credits: { claude: false }, paths: { dist: './out' } });
  const c = load().config;
  assert.deepEqual([c.title, c.slug, c.credits.claude, c.paths.dist], ['From The Cfg', 'from-the-cfg', false, './out']);
  put(files(w).project, { paths: { dist: '' } });
  assert.throws(load, (e) => e instanceof ConfigError && e.key === 'paths.dist');
  put(files(w).project, { paths: { dist: 5 } });
  assert.throws(load, (e) => e instanceof ConfigError && e.key === 'paths.dist');
  put(files(w).project, { creditz: true });
  assert.throws(load, (e) => e instanceof ConfigError && /unknown key "creditz"/.test(e.message));
  put(files(w).project, { verify: { titleFrame: 0 } });
  assert.throws(load, (e) => e.key === 'verify.titleFrame');
});

// ---- the SDK base schema ----

test('the SDK adds only the new neutral keys: the kit\'s keys are untouched and come first, the defaults file and the base keys agree', () => {
  assert.deepEqual(schema.KEYS.slice(0, kit.schema.KEYS.length).map((e) => e.key), kit.schema.KEYS.map((e) => e.key));
  const added = schema.KEYS.slice(kit.schema.KEYS.length).map((e) => e.key);
  assert.deepEqual(added, ['paths.root', 'paths.game', 'paths.dist', 'paths.releases', 'romBuild', 'icon', 'credits.kit', 'credits.emulator', 'credits.claude',
    'verify.romCheck.presses', 'verify.titleFrame', 'itch.screenshots', 'electron.icon']);
  assert.equal(extendSchema(kit.schema), schema, 'memoised');
  assert.equal(extendSchema(schema), schema, 'extending twice changes nothing');
  const defaults = sdkDefaults();
  for (const e of baseKeys()) {
    const leaf = e.key.split('.').reduce((o, p) => o?.[p], defaults);
    assert.deepEqual(leaf, e.default, `${e.key}: the schema default is the one in kit-config-defaults.json`);
    assert.equal(e.validate(e.default), null, `${e.key}: the default is valid`);
  }
  assert.deepEqual(Object.keys(schema.defaultsObject()).filter((k) => !Object.hasOwn(kit.schema.defaultsObject(), k)).sort(), ['credits', 'electron', 'icon', 'itch', 'paths', 'romBuild', 'verify']);
  assert.equal(typeof schema.TYPES.array.parse, 'function');
});

test('a kit\'s configDefaults is rung 5 above the SDK\'s and below every file', () => {
  const w = world();
  assert.equal(kit.configDefaults && Object.keys(kit.configDefaults).length, 0, 'the fixture has none');
  const r = resolve(w, { kitDefaults: { credits: { claude: false }, icon: 'pocket.png' } });
  assert.deepEqual([r.raw.credits.claude, r.raw.credits.kit, r.raw.icon], [false, true, 'pocket.png']);
  put(files(w).user, { credits: { claude: true } });
  assert.equal(resolve(w, { kitDefaults: { credits: { claude: false } } }).raw.credits.claude, true);
});

// ---- paths ----

test('resolvePaths: itch-io-kit/ under the project by default, {root} follows paths.root, each path can be set on its own, absolute paths stay', () => {
  const p = '/proj';
  assert.deepEqual(resolvePaths({ projectRoot: p }), { root: '/proj/itch-io-kit', game: '/proj/itch-io-kit/game', dist: '/proj/itch-io-kit/dist', releases: '/proj/itch-io-kit/releases' });
  assert.deepEqual(resolvePaths({ projectRoot: p, raw: { paths: { root: './kit-stuff' } } }),
    { root: '/proj/kit-stuff', game: '/proj/kit-stuff/game', dist: '/proj/kit-stuff/dist', releases: '/proj/kit-stuff/releases' });
  assert.deepEqual(resolvePaths({ projectRoot: p, raw: { paths: { dist: 'build/out', game: '/abs/game' } } }),
    { root: '/proj/itch-io-kit', game: '/abs/game', dist: '/proj/build/out', releases: '/proj/itch-io-kit/releases' });
  assert.deepEqual(resolvePaths({ projectRoot: p, raw: { paths: { root: '/elsewhere' } } }).dist, '/elsewhere/dist');
  assert.deepEqual(expandPaths({ root: './a', dist: '{root}/d/{root}' }).dist, './a/d/./a', 'only {root} is substituted');
  assert.throws(() => expandPaths({ dist: '{nope}/dist' }), (e) => e instanceof ConfigError && e.key === 'paths.dist');
});

test('resolveGameFolder: paths.game first, then the old game/ when it holds the ROM (legacy: true), --game still wins', () => {
  const w = world();
  const ws = w.project;
  const root = scratch('kitroot');
  const mk = (rel) => { put(path.join(ws, rel, 'a.fix'), ''); };
  const opts = { cwd: ws, root, projectRoot: ws, kit };
  assert.deepEqual(resolveGameFolder(opts), { dir: path.join(ws, 'itch-io-kit', 'game'), source: 'game' }, 'external project, nothing there: the new default folder, not the example');
  mk('game');
  assert.deepEqual(resolveGameFolder(opts), { dir: path.join(ws, 'game'), source: 'game', legacy: true });
  mk('itch-io-kit/game');
  assert.deepEqual(resolveGameFolder(opts), { dir: path.join(ws, 'itch-io-kit', 'game'), source: 'game' }, 'the new folder wins when it holds a ROM');
  const paths = resolvePaths({ projectRoot: ws, raw: { paths: { game: './mine' } } });
  mk('mine');
  assert.deepEqual(resolveGameFolder({ ...opts, paths }), { dir: path.join(ws, 'mine'), source: 'game' });
  assert.equal(resolveGameFolder({ ...opts, paths, game: 'game' }).source, 'flag');
});

// ---- setLayer ----

test('setLayer: writes the one file (rung 2 by default, 3, 4), creates it, keeps sibling keys and comments out of nowhere, refuses a file that is not JSON', () => {
  const w = world();
  const f = files(w);
  const a = setLayer({ projectRoot: w.project, homeDir: w.home, key: 'paths.dist', value: './out' });
  assert.equal(a.file, f.project);
  assert.deepEqual(JSON.parse(fs.readFileSync(f.project, 'utf8')), { paths: { dist: './out' } });
  setLayer({ projectRoot: w.project, homeDir: w.home, key: 'paths.game', value: './g' });
  setLayer({ projectRoot: w.project, homeDir: w.home, key: 'credits.kit', value: false });
  assert.deepEqual(JSON.parse(fs.readFileSync(f.project, 'utf8')), { paths: { dist: './out', game: './g' }, credits: { kit: false } }, 'siblings kept');
  assert.equal(setLayer({ projectRoot: w.project, homeDir: w.home, key: 'icon', value: 'a.png', rung: RUNG.subfolder }).file, f.sub);
  assert.equal(setLayer({ projectRoot: w.project, homeDir: w.home, key: 'icon', value: 'b.png', rung: RUNG.user }).file, f.user);
  assert.equal(where(w, 'icon').value, 'a.png', 'and the stack reads them back: subfolder beats user');
  assert.throws(() => setLayer({ projectRoot: w.project, homeDir: w.home, key: 'icon', value: 'x', rung: RUNG.env }), /cannot be written/);
  put(f.project, '{ broken');
  assert.throws(() => setLayer({ projectRoot: w.project, homeDir: w.home, key: 'icon', value: 'x' }), (e) => e instanceof ConfigError);
  assert.equal(fs.readFileSync(f.project, 'utf8'), '{ broken', 'the broken file was not clobbered');
});

// ---- the CLI: config get / set / where, builds under paths.dist ----

function cli(args, { cwd = copy.dir, env = {}, project = null } = {}) {
  const home = env.HOME ?? scratch('clihome');
  const r = spawnSync(process.execPath, [BIN, ...(project ? ['--project', project] : []), ...args], { cwd, encoding: 'utf8', env: { ...process.env, HOME: home, ITCH_IO_KIT_PATHS_DIST: '', ...env } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
// a project: the fixture kit's own folder is the project when nothing says otherwise, so aim --project at a scratch folder holding a game
function cliProject() {
  const project = scratch('cliproject');
  fs.cpSync(path.join(FIXTURE_DIR, 'example'), path.join(project, 'itch-io-kit', 'game'), { recursive: true, filter: (f) => path.basename(f) !== 'build-config.json' });
  return project;
}

test('config set writes ./itch-io-kit.cfg (--sub the subfolder, --global ~), validated; config get and where reflect every rung', () => {
  const project = cliProject();
  const home = scratch('sethome');
  const run = (args, env = {}) => cli(args, { project, env: { HOME: home, ...env } });
  let r = run(['config', 'get', 'paths.dist']);
  assert.equal(r.out, '{root}/dist\n', r.err);
  r = run(['config', 'where', 'paths.dist']);
  assert.match(r.out, /^paths\.dist = \{root\}\/dist\n  from rung 5 \(sdk defaults\): .*\n  resolves to itch-io-kit\/dist\n$/, 'the raw value stays, and a resolves-to line says where it points');
  assert.equal(JSON.parse(run(['config', 'where', 'paths.dist', '--json']).out).resolved, 'itch-io-kit/dist');
  assert.doesNotMatch(run(['config', 'where', 'icon']).out, /resolves to/, 'only paths.* keys get one');
  r = run(['config', 'set', 'paths.dist=./project-out']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /wrote .*itch-io-kit\.cfg/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(project, CFG_FILE), 'utf8')), { paths: { dist: './project-out' } });
  assert.equal(run(['config', 'get', 'paths.dist']).out, './project-out\n');
  r = run(['config', 'where', 'paths.dist']);
  assert.equal(r.out, `paths.dist = ./project-out\n  from rung 2 (project): ${path.join(project, CFG_FILE)}\n  resolves to project-out\n`);
  assert.equal(run(['config', 'set', '--sub', 'paths.dist=./sub-out', 'icon=art/i.png']).code, 0);
  assert.equal(run(['config', 'where', 'paths.dist']).out.includes('rung 2'), true, 'rung 2 still beats the subfolder');
  assert.match(run(['config', 'where', 'icon']).out, /^icon = art\/i\.png\n  from rung 3 \(subfolder\): /);
  assert.equal(run(['config', 'set', '--global', 'icon=global.png', 'credits.claude=false']).code, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(home, '.itch-io-kit', CFG_FILE), 'utf8')), { icon: 'global.png', credits: { claude: false } });
  assert.match(run(['config', 'where', 'credits.claude']).out, /^credits\.claude = false\n  from rung 4 \(user\): /);
  assert.equal(run(['config', 'get', 'credits.claude']).out, 'false\n');
  // env beats every file
  r = run(['config', 'where', 'paths.dist', '--json'], { ITCH_IO_KIT_PATHS_DIST: './env-out' });
  assert.deepEqual(JSON.parse(r.out), { key: 'paths.dist', value: './env-out', resolved: 'env-out', rung: 1, name: 'env', file: '(environment)' });
  assert.equal(run(['config', 'get', 'paths.dist'], { ITCH_IO_KIT_PATHS_DIST: './env-out' }).out, './env-out\n');
});

test('config where --game <dir>: the folder\'s legacy build-config.json is the project rung, and a paths.* key from it gets its resolves-to line', () => {
  const project = cliProject();
  const game = path.join(project, 'legacy-game');
  fs.cpSync(path.join(FIXTURE_DIR, 'example'), game, { recursive: true });
  const file = path.join(game, 'build-config.json');
  fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), paths: { dist: './legacy-out' } }));
  const r = cli(['config', 'where', 'paths.dist', '--game', game], { project });
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^paths\.dist = \.\/legacy-out\n  from rung 2 \(project \(legacy build-config\.json\)\): .*legacy-game\/build-config\.json\n  resolves to legacy-out\n$/);
  const json = JSON.parse(cli(['config', 'where', 'paths.dist', '--game', game, '--json'], { project }).out);
  assert.equal(json.resolved, 'legacy-out');
  assert.equal(json.value, './legacy-out', 'the raw value stays beside it');
  // with no --game the legacy file is not read at all
  assert.match(cli(['config', 'where', 'paths.dist'], { project }).out, /from rung 5 .*\n  resolves to itch-io-kit\/dist\n$/);
});

test('config set refuses a bad value or an unknown key and writes nothing; config where names an unknown key as an error', () => {
  const project = cliProject();
  const bad = cli(['config', 'set', 'verify.titleFrame=0'], { project });
  assert.equal(bad.code, 1);
  assert.match(bad.err, /verify\.titleFrame/);
  assert.equal(fs.existsSync(path.join(project, CFG_FILE)), false);
  const unknown = cli(['config', 'set', 'nope=1'], { project });
  assert.equal(unknown.code, 1);
  assert.equal(fs.existsSync(path.join(project, CFG_FILE)), false);
  const w = cli(['config', 'where', 'nope'], { project });
  assert.equal(w.code, 1);
  assert.match(w.err, /unknown key "nope"/);
  assert.equal(cli(['config', 'set', '--global', '--sub', 'icon=x'], { project }).code, 2);
});

test('config schema lists the SDK keys after the kit\'s, and config init writes ./itch-io-kit.cfg from the defaults without overwriting', () => {
  const project = cliProject();
  assert.match(cli(['config', 'schema'], { project }).out, /\[paths\]\n {2}paths\.root/);
  const r = cli(['config', 'init'], { project });
  assert.equal(r.code, 0, r.err);
  assert.equal(fs.readFileSync(path.join(project, CFG_FILE), 'utf8'), configFor(kit).serializeConfig(kit.schema.defaultsObject()));
  assert.equal(cli(['config', 'init'], { project }).code, 1);
});

test('build single and itch zip write under itch-io-kit/dist/; paths.dist moves them; --game still wins; release goes to itch-io-kit/releases/', () => {
  const project = cliProject();
  const env = { HOME: scratch('buildhome') };
  const run = (args) => cli(args, { project, env });
  const built = run(['build', 'single']);
  assert.equal(built.code, 0, built.out + built.err);
  assert.equal(fs.existsSync(path.join(project, 'itch-io-kit/dist/single-file/game.html')), true, built.out);
  assert.equal(fs.existsSync(path.join(project, 'dist')), false, 'no bare dist/ in the project root');
  const zip = run(['itch', 'zip']);
  assert.equal(zip.code, 0, zip.out + zip.err);
  assert.equal(fs.existsSync(path.join(project, 'itch-io-kit/dist/itch-io/game-html5.zip')), true, zip.out);
  const { config } = configFor(kit).loadConfig(path.join(project, 'itch-io-kit/game'), { harnessRoot: copy.dir, projectRoot: project, env: {}, homeDir: env.HOME });
  const plan = planSnapshot({ root: project, config, kit });
  assert.equal(plan.dir, path.join(project, 'itch-io-kit/releases/0.1.0'));
  assert.ok(plan.files.some((f) => f.rel === 'single-file/game.html'));
  // paths.dist from the cfg moves the outputs
  assert.equal(run(['config', 'set', 'paths.dist=./out']).code, 0);
  const moved = run(['build', 'single']);
  assert.equal(moved.code, 0, moved.out + moved.err);
  assert.equal(fs.existsSync(path.join(project, 'out/single-file/game.html')), true);
  // and an env var beats the cfg
  assert.equal(run(['config', 'get', 'paths.dist']).out, './out\n');
  const viaEnv = cli(['build', 'single'], { project, env: { ...env, ITCH_IO_KIT_PATHS_DIST: './env-out' } });
  assert.equal(viaEnv.code, 0, viaEnv.out + viaEnv.err);
  assert.equal(fs.existsSync(path.join(project, 'env-out/single-file/game.html')), true);
  // --game <dir> still picks the folder
  const elsewhere = scratch('elsewhere');
  fs.copyFileSync(path.join(FIXTURE_DIR, 'example/game.fix'), path.join(elsewhere, 'other.fix'));
  const flagged = run(['build', 'single', '--game', elsewhere]);
  assert.equal(flagged.code, 0, flagged.out + flagged.err);
  assert.equal(fs.existsSync(path.join(project, 'out/single-file/other.html')), true);
});

test('a legacy build-config.json still builds and the doctor warns config-legacy-file; with itch-io-kit.cfg as well it is an error naming both', () => {
  const project = scratch('legacyproject');
  const game = path.join(project, 'itch-io-kit', 'game');
  fs.cpSync(path.join(SDK_ROOT, 'src/tests/fixtures/good'), game, { recursive: true });
  const env = { HOME: scratch('legacyhome') };
  const doc = JSON.parse(cli(['doctor', '--json'], { project, env }).out);
  const legacy = doc.results.find((r) => r.id === 'config-legacy-file');
  assert.equal(legacy.status, 'warn');
  assert.match(legacy.message, /build-config\.json/);
  assert.equal(doc.summary.error, 0);
  const built = cli(['build', 'single'], { project, env });
  assert.equal(built.code, 0, built.out + built.err);
  assert.equal(fs.existsSync(path.join(project, 'itch-io-kit/dist/single-file/fixture-game.html')), true);
  put(path.join(project, CFG_FILE), { title: 'Both' });
  const both = cli(['build', 'single'], { project, env });
  assert.notEqual(both.code, 0);
  assert.match(both.out + both.err, /itch-io-kit\.cfg/);
  assert.match(both.out + both.err, /build-config\.json/);
});

test('doctor: a game in the old game/ folder still builds, with a paths-legacy-layout warning', () => {
  const project = scratch('oldlayout');
  fs.cpSync(path.join(SDK_ROOT, 'src/tests/fixtures/good'), path.join(project, 'game'), { recursive: true, filter: (f) => path.basename(f) !== 'build-config.json' });
  const env = { HOME: scratch('oldhome') };
  const doc = JSON.parse(cli(['doctor', '--json'], { project, env }).out);
  assert.equal(doc.results.find((r) => r.id === 'paths-legacy-layout').status, 'warn');
  assert.equal(doc.results.find((r) => r.id === 'config-legacy-file').status, 'ok');
  assert.equal(doc.summary.error, 0, JSON.stringify(doc.results.filter((r) => r.status === 'error')));
  const built = cli(['build', 'single'], { project, env });
  assert.equal(built.code, 0, built.out + built.err);
  assert.equal(fs.existsSync(path.join(project, 'itch-io-kit/dist/single-file/good.html')) || fs.readdirSync(path.join(project, 'itch-io-kit/dist/single-file')).length === 1, true);
});

// ---- hardening (r1 kickback): no-ROM stays a failure, a stray root build-config.json, config set in a legacy project ----

test('resolveGameFolder: an external project with an empty or missing game folder never falls back to the kit example/; the build fails on it', () => {
  const w = world();
  const root = scratch('kitroot2');
  const opts = { cwd: w.project, root, projectRoot: w.project, kit };
  const other = world();
  fs.mkdirSync(path.join(other.project, 'itch-io-kit', 'game'), { recursive: true });
  assert.deepEqual(resolveGameFolder({ ...opts, cwd: other.project, projectRoot: other.project }), { dir: path.join(other.project, 'itch-io-kit', 'game'), source: 'game' }, 'empty new folder: still that folder');
  fs.mkdirSync(path.join(w.project, 'game'));
  const legacyEmpty = resolveGameFolder(opts);
  assert.equal(legacyEmpty.source, 'game', 'an empty old game/ is still the game folder, never example/');
  const env = { HOME: scratch('nohome') };
  const built = cli(['build', 'single'], { project: w.project, env });
  assert.notEqual(built.code, 0, 'no ROM: the build fails');
  assert.equal(fs.existsSync(path.join(w.project, 'itch-io-kit', 'dist')), false, 'nothing was built');
  assert.match(built.out + built.err, /no \.fix file|no such folder/);
});

test('both a project-root build-config.json and a game-folder one: the game folder\'s wins and the root one is ignored (a root file was never a real layout)', () => {
  const w = world();
  const gameFile = path.join(w.project, 'itch-io-kit', 'game', 'build-config.json');
  put(gameFile, { title: 'From game folder' });
  put(path.join(w.project, 'build-config.json'), { title: 'From project root' });
  const legacyFiles = [gameFile, path.join(w.project, 'build-config.json')];
  const r = resolve(w, { legacyFiles });
  assert.equal(r.raw.title, 'From game folder');
  assert.equal(r.legacyFile, gameFile);
});

test('config set in a legacy project (a build-config.json, no itch-io-kit.cfg) refuses instead of creating a second file; the build still works; --game keeps editing the old file', () => {
  const project = scratch('legacyset');
  fs.cpSync(path.join(SDK_ROOT, 'src/tests/fixtures/good'), path.join(project, 'itch-io-kit', 'game'), { recursive: true });
  const env = { HOME: scratch('legacysethome') };
  const set = cli(['config', 'set', 'contactEmail=a@b.co'], { project, env });
  assert.equal(set.code, 1, set.out + set.err);
  assert.match(set.err, /old settings file/);
  assert.match(set.err, /--game/);
  assert.equal(fs.existsSync(path.join(project, CFG_FILE)), false, 'no itch-io-kit.cfg was created');
  for (const verb of [['config', 'init'], ['config', 'walk', '--set', 'contactEmail=a@b.co']]) {
    const r = cli(verb, { project, env });
    assert.equal(r.code, 1, verb.join(' ') + r.out + r.err);
    assert.equal(fs.existsSync(path.join(project, CFG_FILE)), false, `${verb.join(' ')} created no cfg`);
  }
  const built = cli(['build', 'single'], { project, env });
  assert.equal(built.code, 0, built.out + built.err);
  const viaGame = cli(['config', 'set', 'contactEmail=a@b.co', '--game', path.join(project, 'itch-io-kit', 'game')], { project, env });
  assert.equal(viaGame.code, 0, viaGame.out + viaGame.err);
  assert.equal(cli(['build', 'single'], { project, env }).code, 0);
});
