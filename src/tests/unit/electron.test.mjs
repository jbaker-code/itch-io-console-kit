/**
 * electron.test.mjs — the desktop app's parts that run without Electron (conventions electron.md E1 to E10):
 *   window-state.js's placement maths (size kept to the picture's shape, clamped, a saved place only on a connected display),
 *   the desktop.* config keys (validation, derived defaults, the doctor's fixed-forever warning, kept out of the single file),
 *   the app folder (package.json for main.js, exactly four files), the electron-builder config (E7's settings), the pins,
 *   main.js read against E1 to E6 and E10, and the packaging helpers (the run folder's delete guard, the zip check on small
 *   real zips, the older-zip matcher, the Electron cache lookup, what each zip must hold), and the router's bad usage.
 * The real app (boot, origin, save, links) is src/tests/electron/electron.spec.mjs (npm run test:electron).
 * Scratch goes to os.tmpdir()/itch-io-console-kit/t3-03-unit/<pid>/ and is removed at the end.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { place, overlap, load, FILE, FRAME, restore, track } from '../../electron/window-state.js';
import { builderConfig, APP_FILES } from '../../electron/electron-builder.config.js';
import { appPackage, stageApp, ElectronAppError } from '../../build/electron-app.mjs';
import * as pkg from '../../build/electron-package.mjs';
import { configFor } from '../../build/config.mjs';
import { doctorReport } from '../../build/doctor.mjs';
import { buildSingleFile } from '../../build/single-file.mjs';
import { namesFor } from '../../build/names.mjs';
import { buildNotices } from '../../build/notices.mjs';
import { listGameFolder } from '../../build/game-folder.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

// the fixture kit, copied (a few KB, node_modules/@jbaker-code/itch-io-console-kit linked to this repo): the CLI runs in it and
// the single file it builds goes to its dist/, never into the repo
const copy = await copyFixtureKit();
const kit = copy.kit;
const ROOT = copy.dir;
const EXAMPLE = path.join(ROOT, 'example');
const { schemaEntry, schemeFromSlug, RESERVED_SCHEMES } = kit.schema;
const { loadConfig, resolveConfig, resolveDesktop, validateConfig } = configFor(kit);
const { outputNames } = namesFor(kit);
const SDK_ELECTRON = path.join(SDK_ROOT, 'src/electron');
const TMP = fs.realpathSync(os.tmpdir());
const BASE = path.join(scratchRoot(SDK_ROOT), 't3-03-unit', String(process.pid));
const scratch = (name) => { const d = path.join(BASE, name); fs.mkdirSync(d, { recursive: true }); return d; };
after(() => { copy.cleanup(); if (BASE.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(BASE, { recursive: true, force: true }); });   // our own per-pid folder

const NODE = process.execPath;
const cli = (...args) => {
  const r = spawnSync(NODE, [path.join(ROOT, 'bin/fixture-itch'), ...args], { encoding: 'utf8', cwd: ROOT });
  return { code: r.status, out: r.stdout, err: r.stderr };
};

// ---- window-state.js

const AREA = { x: 0, y: 25, width: 1920, height: 1175 };
const OPTS = { size: { width: 768, height: 720 }, min: { width: 512, height: 480 }, aspect: 256 / 240 };
const at = (saved, extra = {}) => place({ saved, ...OPTS, primary: AREA, displays: [AREA], ...extra });

test('window-state: a fresh window is the default size, centred (no position)', () => {
  assert.deepEqual(at({}), { width: 768, height: 720 });
});

test('window-state: a saved size comes back, reshaped to the picture by its width', () => {
  assert.deepEqual(at({ width: 1024, height: 960 }), { width: 1024, height: 960 });
  assert.deepEqual(at({ width: 1024, height: 500 }), { width: 1024, height: 960 }, 'the height follows the width');
});

test('window-state: never smaller than the minimum, never bigger than the display, the shape kept either way', () => {
  assert.deepEqual(at({ width: 100, height: 100 }), { width: 512, height: 480 });
  const big = at({ width: 5000, height: 5000 });
  assert.equal(big.height, AREA.height);
  assert.equal(big.width, Math.round(AREA.height * OPTS.aspect));
  // a display smaller than the minimum: the minimum wins (the OS clips the window, it is never made unusably small)
  const tiny = place({ saved: {}, ...OPTS, primary: { x: 0, y: 0, width: 400, height: 300 } });
  assert.deepEqual(tiny, { width: 512, height: 480 });
});

test('window-state: junk in the file is ignored', () => {
  for (const saved of [{ width: 'big' }, { width: -5, height: NaN }, { x: '10', y: 10 }, { width: Infinity }]) {
    const r = at(saved);
    assert.equal(r.width, 768, JSON.stringify(saved));
    assert.equal(r.x, undefined, JSON.stringify(saved));
  }
});

test('window-state: a saved place is kept while at least half the window is on a connected display', () => {
  assert.deepEqual(at({ x: 100, y: 100, width: 768, height: 720 }), { width: 768, height: 720, x: 100, y: 100 });
  // half off the right edge: exactly half on, kept
  assert.equal(at({ x: AREA.width - 384, y: 100 }).x, AREA.width - 384);
  // more than half off: dropped, Electron centres the window
  assert.equal(at({ x: AREA.width - 300, y: 100 }).x, undefined);
  // on a second display that is still connected
  const second = { x: 1920, y: 0, width: 1920, height: 1080 };
  assert.deepEqual(at({ x: 2100, y: 100 }, { displays: [AREA, second] }), { width: 768, height: 720, x: 2100, y: 100 });
  // the same place after that display was unplugged
  assert.equal(at({ x: 2100, y: 100 }).x, undefined);
});

test('window-state: overlap is the share of the rect inside the area', () => {
  assert.equal(overlap({ x: 0, y: 0, width: 10, height: 10 }, { x: 0, y: 0, width: 10, height: 10 }), 1);
  assert.equal(overlap({ x: 5, y: 0, width: 10, height: 10 }, { x: 0, y: 0, width: 10, height: 10 }), 0.5);
  assert.equal(overlap({ x: 20, y: 0, width: 10, height: 10 }, { x: 0, y: 0, width: 10, height: 10 }), 0);
});

test('window-state: restore reads the file and the screen, leaving FRAME pixels for the title bar; track saves on close', () => {
  const dir = scratch('ws');
  const screen = { getPrimaryDisplay: () => ({ workArea: AREA }), getAllDisplays: () => [{ workArea: AREA }] };
  assert.deepEqual(load(dir), {});
  fs.writeFileSync(path.join(dir, FILE), '{not json');
  assert.deepEqual(load(dir), {});
  fs.writeFileSync(path.join(dir, FILE), JSON.stringify({ x: 50, y: 60, width: 2000, height: 2000 }));
  const r = restore(dir, OPTS, screen);
  assert.equal(r.height, AREA.height - FRAME);
  assert.deepEqual([r.x, r.y], [50, 60]);
  // track: the content size and the outer position, written on close
  const handlers = {};
  const win = {
    on: (ev, fn) => { handlers[ev] = fn; }, isDestroyed: () => false, isMinimized: () => false, isFullScreen: () => false,
    getBounds: () => ({ x: 7, y: 8, width: 900, height: 900 }), getContentSize: () => [640, 600],
  };
  track(win, dir);
  handlers.close();
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, FILE), 'utf8')), { x: 7, y: 8, width: 640, height: 600 });
});

// ---- desktop.* config keys

test('desktop.scheme: lowercase letters only, 2 to 32, not a scheme the browser owns', () => {
  const v = schemaEntry('desktop.scheme').validate;
  for (const ok of [null, 'fixturedemo', 'ab']) assert.equal(v(ok), null, String(ok));
  for (const bad of ['One', 'one-hundred', 'one2', 'a', 'x'.repeat(33), '', 7, ...RESERVED_SCHEMES]) assert.notEqual(v(bad), null, String(bad));
});

test('desktop.appName, appId, background: what each refuses', () => {
  const name = schemaEntry('desktop.appName').validate;
  for (const ok of [null, 'Fixture Demo', 'Game: The Sequel'.replace(':', ' -')]) assert.equal(name(ok), null, String(ok));
  for (const bad of ['a/b', 'a:b', 'a\\b', ' lead', 'trail ', 'dot.', '', 'x'.repeat(65), 'a?b']) assert.notEqual(name(bad), null, bad);
  const id = schemaEntry('desktop.appId').validate;
  for (const ok of [null, 'io.itch.fixture-demo', 'org.example.fixture']) assert.equal(id(ok), null, String(ok));
  for (const bad of ['squares', 'io..x', '.io.x', 'io.x.', 'io x.y', '1io.x']) assert.notEqual(id(bad), null, bad);
  const bg = schemaEntry('desktop.background').validate;
  assert.equal(bg(null), null);
  assert.equal(bg('#1a2b3c'), null);
  assert.notEqual(bg('red'), null);
});

test('desktop defaults derive from the slug, title and display.background; set values win', () => {
  assert.equal(schemeFromSlug('fixture-demo'), 'fixturedemo');
  assert.equal(schemeFromSlug('2048'), 'fixgame', 'a slug without letters still gives a valid scheme (the kit\'s own fallback)');
  assert.equal(schemeFromSlug('http'), 'fixhttpgame', 'never a reserved scheme');
  assert.equal(schemaEntry('desktop.scheme').validate(schemeFromSlug('x-1')), null);
  const c = resolveDesktop(resolveConfig({ title: 'Pixel Pals', display: { background: '#102030' } }));
  assert.deepEqual(c.desktop, { scheme: 'pixelpals', appName: 'Pixel Pals', appId: 'io.itch.pixel-pals', background: '#102030' });
  const set = resolveDesktop(resolveConfig({ title: 'Pixel Pals', desktop: { scheme: 'pals', appName: 'Pals', appId: 'org.x.pals', background: '#ffffff' } }));
  assert.deepEqual(set.desktop, { scheme: 'pals', appName: 'Pals', appId: 'org.x.pals', background: '#ffffff' });
  assert.deepEqual(validateConfig({ desktop: { scheme: 'Bad-Scheme' } }).map((p) => p.key), ['desktop.scheme']);
  assert.equal(loadConfig(EXAMPLE, { harnessRoot: ROOT }).config.desktop.scheme, 'fixturedemo');
});

function copyExample(name, edit) {
  const dir = scratch(name);
  for (const f of fs.readdirSync(EXAMPLE)) fs.copyFileSync(path.join(EXAMPLE, f), path.join(dir, f));
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, 'build-config.json'), 'utf8'));
  edit(cfg);
  fs.writeFileSync(path.join(dir, 'build-config.json'), JSON.stringify(cfg, null, 2));
  return dir;
}
const desktopCheck = async (dir) => (await doctorReport({ kit, root: ROOT, cwd: ROOT, game: dir, only: ['config'] })).outcome.results.find((r) => r.id === 'config-desktop');

test('doctor: config-desktop is ok on the example, warns when scheme, appName or appId is left to its default, errors on a bad one', async () => {
  assert.equal((await desktopCheck(EXAMPLE)).status, 'ok');
  const unset = await desktopCheck(copyExample('doc-unset', (c) => { delete c.desktop; }));
  assert.equal(unset.status, 'warn');
  assert.match(unset.message, /desktop\.scheme, desktop\.appName, desktop\.appId are left to the default/);
  assert.match(unset.detail.join('\n'), /desktop\.scheme is "fixturedemo"/);
  const one = await desktopCheck(copyExample('doc-one', (c) => { c.desktop.appId = null; }));
  assert.equal(one.status, 'warn');
  assert.match(one.message, /^desktop\.appId is left/);
  // C5: one key reads "it", several read "they"
  assert.match(one.message, /set it before the first desktop release, it can never change after \(the save lives behind it\)/);
  assert.doesNotMatch(one.message, /\bthey\b|\bthem\b/);
  assert.match(unset.message, /set them before the first desktop release, they can never change after \(the save lives behind them\)/);
  const bad = await desktopCheck(copyExample('doc-bad', (c) => { c.desktop.scheme = 'Fixture-Demo'; }));
  assert.equal(bad.status, 'error');
  assert.match(bad.message, /desktop\.scheme/);
});

test('the single file carries nothing from the desktop keys (nothing from Electron reaches it)', () => {
  const { html } = buildSingleFile({ root: ROOT, gameDir: EXAMPLE, kit });
  const inline = JSON.parse(html.match(/<script type="application\/json" id="console-kit-config">(.*?)<\/script>/s)[1]);
  assert.equal(Object.hasOwn(inline, 'desktop'), false);
  assert.doesNotMatch(html, /fixturedemo|io\.itch\.fixture-demo/);
});

// ---- the app folder and the builder config

test('appPackage: package.json for main.js from the config; sizes are 3x and 2x the kit\'s picture, never under 720 and 480 high', () => {
  const { config } = loadConfig(EXAMPLE, { harnessRoot: ROOT });
  const p = appPackage(config, { kit });
  assert.deepEqual({ name: p.name, productName: p.productName, version: p.version, main: p.main, type: p.type }, { name: 'fixture-demo', productName: 'Fixture Demo', version: config.version, main: 'main.js', type: 'module' });
  // the fixture picture is 96 x 64 (3:2): 3x and 2x are 192 and 128 high, under the floor the start and about screens need
  assert.deepEqual(p.consoleKit, { scheme: 'fixturedemo', background: '#000000', aspect: 96 / 64, size: { width: 1080, height: 720 }, min: { width: 720, height: 480 } });
  assert.match(p.description, /^Fixture Demo, a Fixture Pocket game$/);
  const wide = appPackage({ ...config, display: { ...config.display, aspect: '16:9' } }, { kit });
  assert.deepEqual([wide.consoleKit.size, wide.consoleKit.min], [{ width: 1280, height: 720 }, { width: 853, height: 480 }]);
  // a picture tall enough that 3x clears the floor: the multiples apply as they did for the original 240-line picture
  const big = appPackage(config, { kit: { ...kit, display: { ...kit.display, width: 256, height: 240, aspects: { ...kit.display.aspects, '3:2': null } } } });
  assert.deepEqual([big.consoleKit.size, big.consoleKit.min], [{ width: 768, height: 720 }, { width: 512, height: 480 }]);
  assert.match(appPackage(config, { kit: { ...kit, name: 'NES' } }).description, /, an NES game$/);
  assert.throws(() => appPackage({ ...config, desktop: {} }, { kit }), ElectronAppError);
});

// a small PNG standing in for dist/electron/build/icon.png, so the stage tests need no earlier build
const ICON = () => { const f = path.join(scratch('icon'), 'icon.png'); fs.writeFileSync(f, Buffer.from('89504e470d0a1a0a00000000', 'hex')); return f; };

// stageApp reads the built single file under dist/: build the fixture's once
fs.mkdirSync(path.join(ROOT, 'itch-io-kit/dist/single-file'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'itch-io-kit/dist/single-file/fixture-demo.html'), buildSingleFile({ root: ROOT, gameDir: EXAMPLE, kit }).html);

test('stageApp: exactly the shell, the single file byte for byte, the icon and package.json; refuses a used or relative folder', () => {
  const dir = path.join(scratch('stage'), 'app');
  const icon = ICON();
  const r = stageApp({ root: ROOT, gameDir: EXAMPLE, kit, dir, icon });
  // C4: electron.md's asset table puts the game's icon.png in the app files, for the window
  assert.ok(fs.readFileSync(path.join(dir, 'icon.png')).equals(fs.readFileSync(icon)));
  assert.ok(APP_FILES.includes('icon.png'));
  const list = (d, pre = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(path.join(d, e.name), `${pre}${e.name}/`) : [`${pre}${e.name}`])).sort();
  assert.deepEqual(list(dir), [...APP_FILES].sort());
  assert.ok(fs.readFileSync(path.join(dir, 'app/index.html')).equals(fs.readFileSync(path.join(ROOT, 'itch-io-kit/dist/single-file/fixture-demo.html'))));
  for (const f of ['main.js', 'window-state.js']) assert.ok(fs.readFileSync(path.join(dir, f)).equals(fs.readFileSync(path.join(SDK_ELECTRON, f))), `${f}, the SDK's`);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')), r.pkg);
  assert.throws(() => stageApp({ root: ROOT, gameDir: EXAMPLE, kit, dir, icon }), /not empty/);
  assert.throws(() => stageApp({ root: ROOT, gameDir: EXAMPLE, kit, dir: 'relative/app', icon }), /absolute/);
  assert.throws(() => stageApp({ root: ROOT, gameDir: EXAMPLE, kit, dir: path.join(scratch('stage2'), 'a'), singleFile: path.join(BASE, 'missing.html'), icon }), /does not exist/);
  assert.throws(() => stageApp({ root: ROOT, gameDir: EXAMPLE, kit, dir: path.join(scratch('stage3'), 'a'), icon: path.join(BASE, 'no-icon.png') }), /fixture-itch build icon/);
});

test('electron-builder config: E7 and E8 settings, the files list is the app folder and nothing else', () => {
  const c = builderConfig({ appId: 'io.itch.x', productName: 'X', electronVersion: '45.0.0', out: '/o', icon: '/i.png' });
  assert.equal(c.asar, true);
  assert.equal(c.npmRebuild, false);
  assert.deepEqual(c.files, ['main.js', 'window-state.js', 'app/index.html', 'icon.png', 'package.json']);
  assert.deepEqual(c.mac.target, [{ target: 'dir' }]);
  assert.deepEqual(c.win.target, [{ target: 'dir' }]);
  assert.deepEqual([c.mac.identity, c.mac.hardenedRuntime, c.mac.gatekeeperAssess, c.win.signAndEditExecutable], [null, false, false, false]);
  assert.deepEqual([c.appId, c.productName, c.electronVersion, c.mac.icon, c.win.icon], ['io.itch.x', 'X', '45.0.0', '/i.png', '/i.png']);
  assert.notEqual(builderConfig({ appId: 'a.b' }), builderConfig({ appId: 'a.b' }), 'a fresh object each time');
});

test('package.json: Electron 45.0.0 and electron-builder 25.1.8 pinned exactly, the desktop scripts', () => {
  const p = JSON.parse(fs.readFileSync(path.join(SDK_ROOT, 'package.json'), 'utf8'));
  assert.equal(p.devDependencies.electron, '45.0.0');
  assert.equal(p.devDependencies['electron-builder'], '25.1.8');
  assert.equal(p.peerDependencies.electron, '45.0.0');
  assert.equal(p.peerDependencies['electron-builder'], '25.1.8');
  assert.equal(pkg.electronVersion(SDK_ROOT), '45.0.0', 'electronVersion reads the pin from a package.json (here the SDK\'s; a kit pins its own)');
  assert.throws(() => pkg.electronVersion(ROOT), /must be an exact version/, 'the fixture kit pins no electron, so the build would stop and say so');
  assert.equal(p.scripts['test:electron'], 'playwright test --config src/tests/electron/playwright.config.mjs');
  assert.equal(p.scripts['pretest:electron'], 'node src/tests/electron/lib/build-fixture-zips.mjs');
});

// ---- main.js read against the checklist (the behaviour itself is the _electron suite's)

test('main.js: E1 to E6 and E10 in the source', () => {
  const src = fs.readFileSync(path.join(SDK_ELECTRON, 'main.js'), 'utf8');
  const code = src.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.ok(src.split('\n').length < 150, `main.js is ${src.split('\n').length} lines`);
  for (const f of ['main.js', 'window-state.js', 'electron-builder.config.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(SDK_ELECTRON, f), 'utf8'), /loadFile|file:\/\//, `${f} never loads from disk (E1)`);
  }
  assert.match(code, /win\.loadURL\(`\$\{ORIGIN\}\/index\.html`\)/);
  assert.ok(code.indexOf('registerSchemesAsPrivileged') < code.indexOf('whenReady'), 'registered before ready (E2)');
  assert.match(code, /privileges: \{ standard: true, secure: true, supportFetchAPI: true, stream: true \}/);
  assert.match(code, /protocol\.handle\(SCHEME/);
  assert.match(code, /'content-type': 'text\/html; charset=utf-8'/);
  assert.match(code, /setWindowOpenHandler\(\(\{ url \}\) => \{ openExternal\(url\); return \{ action: 'deny' \}; \}\)/);
  assert.match(code, /if \(isWeb\(url\)\) shell\.openExternal\(url\)/);
  assert.match(code, /will-navigate/);
  assert.match(code, /contextIsolation: true, nodeIntegration: false, sandbox: true/);
  assert.doesNotMatch(code, /preload\s*:/, "no preload in webPreferences (E5)");
  assert.match(code, /requestSingleInstanceLock/);
  assert.match(code, /second-instance/);
  assert.match(code, /backgroundColor: OPTS\.background/);
  assert.match(code, /autoHideMenuBar: true/);
  assert.match(code, /setMenuBarVisibility\(false\)/);
  assert.match(code, /'window-all-closed', \(\) => \{ if \(process\.platform !== 'darwin'\) app\.quit\(\); \}/);
  assert.match(code, /'activate'/);
  const fixed = src.slice(src.indexOf('FIXED FOREVER'), src.indexOf('const ORIGIN'));
  for (const name of ['SCHEME', 'HOST', 'APP_NAME', 'appId']) assert.match(fixed, new RegExp(name), `the FIXED FOREVER block names ${name} (E4)`);
  assert.match(fs.readFileSync(path.join(SDK_ELECTRON, 'electron-builder.config.js'), 'utf8'), /FIXED FOREVER[\s\S]*appId: o\.appId/);
});

// ---- packaging helpers

test('the run folder: a mkdtemp folder under os.tmpdir()/itch-io-console-kit/electron/, nothing exported removes a folder, openRun can delete nothing', () => {
  const r = pkg.createRun({ root: SDK_ROOT, removeOnSuccess: true });   // the module removes both when this test process exits 0
  const r2 = pkg.createRun({ root: SDK_ROOT, removeOnSuccess: true });
  assert.equal(path.dirname(r.dir), path.join(scratchRoot(SDK_ROOT), 'electron'));
  assert.match(r.name, /^run-\d{8}-\d{6}-\d+-\w{6}$/);
  assert.notEqual(r.dir, r2.dir, 'two runs never share a folder');
  assert.equal(fs.existsSync(r.dir), true);
  assert.equal(r.isMine(path.join(r.dir, 'a')), true);
  assert.equal(r.isMine(path.dirname(r.dir)), false);
  assert.deepEqual(Object.keys(r).sort(), ['dir', 'isMine', 'keep', 'name']);
  const opened = pkg.openRun(r.dir, { root: SDK_ROOT });
  assert.deepEqual(Object.keys(opened).sort(), ['dir', 'isMine', 'name'], 'a folder opened from the command line comes back with nothing that can remove it');
  assert.throws(() => pkg.openRun(BASE, { root: SDK_ROOT }), /not a run folder/);
  assert.throws(() => pkg.openRun(path.join(r.dir, 'nope'), { root: SDK_ROOT }), /does not exist/);
  for (const name of Object.keys(pkg)) assert.doesNotMatch(name, /^(remove|rm|delete|clean|wipe)/i, `${name}: no function in this module takes a folder to remove`);
});

// the exit handler runs in a child process (the one that made the folder): removed on exit 0 when asked, kept on a failure or keep()
test('the run folder goes only when the process that made it exits 0 and asked for it', () => {
  const holder = scratch('exit-hook');
  const run = (opts, code, extra = '') => {
    const script = `import * as pkg from ${JSON.stringify(path.join(SDK_ROOT, 'src/build/electron-package.mjs'))};
const r = pkg.createRun({ root: ${JSON.stringify(SDK_ROOT)}, tmp: ${JSON.stringify(holder)}, ...${JSON.stringify(opts)} }); ${extra}
process.stdout.write(r.dir); process.exitCode = ${code};`;
    const c = spawnSync(NODE, ['--input-type=module', '-e', script], { encoding: 'utf8' });
    assert.equal(c.status, code, c.stderr);
    return c.stdout;
  };
  assert.equal(fs.existsSync(run({ removeOnSuccess: true }, 0)), false, 'asked, exit 0: removed');
  assert.equal(fs.existsSync(run({ removeOnSuccess: true }, 1)), true, 'a failed run is kept for a look');
  assert.equal(fs.existsSync(run({ removeOnSuccess: true }, 0, 'r.keep();')), true, 'keep() wins');
  assert.equal(fs.existsSync(run({}, 0)), true, 'not asked: kept');
});

// C1 at the call site: the router's zip step, on a FAKE project root under os.tmpdir(), moves aside only the zips of the arch it zips
test('electron zip --arch arm64 on a fake dist/electron with both mac zips moves aside only the arm64 zip (T3-03 C1, router level)', async () => {
  const fake = await copyFixtureKit();   // a fake project root: a copy of the fixture kit with its own dist/
  const root = fake.dir;
  const { config } = loadConfig(path.join(root, 'example'), { harnessRoot: root });
  fs.mkdirSync(path.join(root, 'itch-io-kit/dist/single-file'), { recursive: true });
  fs.writeFileSync(path.join(root, 'itch-io-kit/dist/single-file', `${config.slug}.html`), buildSingleFile({ root, gameDir: path.join(root, 'example'), kit: fake.kit }).html);
  const zipName = (arch) => path.basename(outputNames(config, { os: 'mac', arch }).desktopZip);
  const base = path.join(scratchRoot(SDK_ROOT), 'electron');
  fs.mkdirSync(base, { recursive: true });
  const runDir = fs.mkdtempSync(path.join(base, `unit-c1-${process.pid}-`));   // a run folder as `build --no-zip` leaves one
  try {
    const arches = ['arm64', 'x64'];
    const built = arches.map((arch) => { const app = path.join(runDir, `app-${arch}`); fs.mkdirSync(app); return { os: 'mac', arch, app, distZip: null }; });
    fs.writeFileSync(path.join(runDir, 'run.json'), JSON.stringify({ built, skipped: [] }));
    const go = (...extra) => {
      for (const a of arches) { fs.mkdirSync(path.join(root, 'itch-io-kit/dist/electron'), { recursive: true }); fs.writeFileSync(path.join(root, 'itch-io-kit/dist/electron', zipName(a)), `old ${a}`); }
      const r = spawnSync(NODE, [path.join(root, 'bin/fixture-itch'), 'electron', 'zip', '--run', runDir, '--game', 'example', ...extra], { encoding: 'utf8', cwd: root });
      const left = fs.readdirSync(path.join(root, 'itch-io-kit/dist/electron')).sort();
      return { left, r };
    };
    const one = go('--os', 'mac', '--arch', 'arm64');
    assert.deepEqual(one.left, [zipName('x64')], `${one.r.stdout}${one.r.stderr}`);   // the arm64 zip moved aside (the zip step then fails on the fake app: that is not what is tested)
    assert.match(one.r.stdout, new RegExp(`moved the older ${zipName('arm64').replace(/\./g, '\\.')}`));
    assert.equal(fs.existsSync(runDir), true, 'the zip verb never removes a folder named on the command line');
    const other = go('--os', 'mac', '--arch', 'x64');
    assert.deepEqual(other.left, [zipName('arm64')], 'and the other way round');
  } finally { if (runDir.startsWith(base + path.sep)) fs.rmSync(runDir, { recursive: true, force: true }); fake.cleanup(); }
});

test('findElectronZip: the cache folder or one level down; null when absent', () => {
  const cache = scratch('cache');
  fs.mkdirSync(path.join(cache, 'abc123'));
  fs.writeFileSync(path.join(cache, 'electron-v45.0.0-win32-x64.zip'), '');
  fs.writeFileSync(path.join(cache, 'abc123', 'electron-v45.0.0-darwin-arm64.zip'), '');
  assert.equal(pkg.findElectronZip('45.0.0', 'win32', 'x64', { dirs: [cache] }), path.join(cache, 'electron-v45.0.0-win32-x64.zip'));
  assert.equal(pkg.findElectronZip('45.0.0', 'darwin', 'arm64', { dirs: [cache] }), path.join(cache, 'abc123', 'electron-v45.0.0-darwin-arm64.zip'));
  assert.equal(pkg.findElectronZip('45.0.0', 'darwin', 'x64', { dirs: [cache, path.join(cache, 'nope')] }), null);
});

test('olderZips: this game\'s desktop zips for one OS at any version and arch, nothing else', () => {
  const dir = scratch('itch-io-kit/dist');
  const names = ['sq-1.0.0-mac-arm64.zip', 'sq-0.9.0-mac-x64.zip', 'sq-1.0.0-win-x64.zip', 'other-1.0.0-mac-x64.zip', 'sq-html5.zip', 'sq-1.0.0-mac-arm64.zip.partial', 'notes.txt'];
  for (const n of names) fs.writeFileSync(path.join(dir, n), '');
  const config = { slug: 'sq', title: 'Sq', version: '1.0.0', names: { desktopZip: '{slug}-{version}-{os}-{arch}.zip' } };
  assert.deepEqual(pkg.olderZips(dir, config, 'mac', undefined, kit).sort(), ['sq-0.9.0-mac-x64.zip', 'sq-1.0.0-mac-arm64.zip']);
  assert.deepEqual(pkg.olderZips(dir, config, 'win', undefined, kit), ['sq-1.0.0-win-x64.zip']);
  // C1: with an arch, only that arch's zips (any version): the other arch's zip stays in dist/
  assert.deepEqual(pkg.olderZips(dir, config, 'mac', 'arm64', kit), ['sq-1.0.0-mac-arm64.zip']);
  assert.deepEqual(pkg.olderZips(dir, config, 'mac', 'x64', kit), ['sq-0.9.0-mac-x64.zip']);
  assert.deepEqual(pkg.olderZips(path.join(dir, 'none'), config, 'win', undefined, kit), []);
});

test('planZip: README, the licences (all under licenses/: Electron\'s beside the README on macOS, in the app folder on Windows), the privacy text', () => {
  const { config, harnessVersion } = loadConfig(EXAMPLE, { harnessRoot: ROOT });
  const listing = listGameFolder(EXAMPLE, { kit });
  const mac = pkg.planZip({ root: ROOT, gameDir: EXAMPLE, kit, config, harnessVersion, listing, os: 'mac', arch: 'arm64' });
  const F = 'Fixture Demo 1.0.0 (macOS arm64)';
  assert.equal(mac.zipName, 'fixture-demo-1.0.0-mac-arm64.zip');
  assert.deepEqual(mac.expect, [
    `${F}/Fixture Demo.app/Contents/MacOS/Fixture Demo`, `${F}/Fixture Demo.app/Contents/Resources/app.asar`, `${F}/Fixture Demo.app/Contents/Info.plist`,
    ...['README.txt', 'licenses/LICENSE.txt', 'licenses/NOTICE.txt', 'licenses/NOTICE.console-kit.txt', 'licenses/LICENSE.fakecore.txt', 'licenses/OFL.txt', 'licenses/LICENSE.electron.txt', 'licenses/LICENSES.chromium.html', 'privacy-policy.txt'].map((n) => `${F}/${n}`),
  ]);
  const win = pkg.planZip({ root: ROOT, gameDir: EXAMPLE, kit, config, harnessVersion, listing, os: 'win', arch: 'x64' });
  const W = 'Fixture Demo 1.0.0 (Windows x64)';
  assert.ok(win.expect.includes(`${W}/Fixture Demo/Fixture Demo.exe`));
  assert.ok(win.expect.includes(`${W}/Fixture Demo/licenses/LICENSE.electron.txt`));
  assert.ok(win.expect.includes(`${W}/Fixture Demo/licenses/LICENSES.chromium.html`));
  assert.ok(!win.expect.includes(`${W}/LICENSE.electron.txt`));
  assert.equal(win.readme, buildNotices({ root: ROOT, gameDir: EXAMPLE, listing, config, harnessVersion, target: 'electron', os: 'win', arch: 'x64', kit }).readme);
  assert.match(win.readme, /in the licenses folder inside\s+the\s+"Fixture Demo" folder,\s+next to the exe/);
  assert.match(mac.readme, /System Settings -> Privacy & Security[\s\S]*Open Anyway/);
  // the electron README names the app by desktop.appName, not the title
  const renamed = { ...config, desktop: { ...config.desktop, appName: 'Demo Desktop' } };
  const r = pkg.planZip({ root: ROOT, gameDir: EXAMPLE, kit, config: renamed, harnessVersion, listing, os: 'mac', arch: 'x64' });
  assert.match(r.readme, /Drag "Demo Desktop\.app"/);
  assert.ok(r.expect[0].endsWith('/Demo Desktop.app/Contents/MacOS/Demo Desktop'));
});

test('assertZipContains on real zips: one folder with everything passes; a missing file or a second top entry fails', () => {
  const dir = scratch('zips');
  const folder = path.join(dir, 'stage', 'Game 1.0.0 (macOS arm64)');
  fs.mkdirSync(path.join(folder, 'Game.app/Contents/MacOS'), { recursive: true });
  fs.writeFileSync(path.join(folder, 'Game.app/Contents/MacOS/Game'), 'bin');
  fs.writeFileSync(path.join(folder, 'README.txt'), 'hi');
  const expect = ['Game 1.0.0 (macOS arm64)/Game.app/Contents/MacOS/Game', 'Game 1.0.0 (macOS arm64)/README.txt'];
  const good = path.join(dir, 'good.zip');
  pkg.zipFolder(process.platform === 'darwin' ? 'mac' : 'win', folder, good);
  assert.deepEqual(pkg.assertZipContains(good, expect), []);
  assert.deepEqual(pkg.assertZipContains(good, [...expect, 'Game 1.0.0 (macOS arm64)/OFL.txt']), ['missing Game 1.0.0 (macOS arm64)/OFL.txt']);
  const tarZip = path.join(dir, 'tar.zip');
  pkg.zipFolder('win', folder, tarZip);
  assert.deepEqual(pkg.assertZipContains(tarZip, expect), [], 'the Windows path (tar -a) gives the same layout');
  assert.equal(pkg.readFromZip(tarZip, 'Game 1.0.0 (macOS arm64)/README.txt').toString(), 'hi');
  fs.writeFileSync(path.join(dir, 'stage', 'stray.txt'), 'x');
  const two = path.join(dir, 'two.zip');
  spawnSync('zip', ['-q', '-r', two, 'Game 1.0.0 (macOS arm64)', 'stray.txt'], { cwd: path.join(dir, 'stage') });
  assert.match(pkg.assertZipContains(two, expect)[0], /one folder, it has 2 top-level entries/);
});

// ---- the router

test('electron router: bad usage exits 2, zip needs --run, stage writes the app folder where it is told', () => {
  assert.equal(cli('electron', 'build', '--os', 'linux').code, 2);
  assert.equal(cli('electron', 'build', '--arch', 'ia32').code, 2);
  assert.equal(cli('electron', 'build', '--frob').code, 2);
  const z = cli('electron', 'zip', '--game', 'example');
  assert.equal(z.code, 2);
  assert.match(z.err, /--run <dir> is required/);
  assert.equal(cli('electron', 'zip', '--game', 'example', '--run', BASE).code, 1, 'a folder that is not a run folder');
  assert.equal(cli('build', 'electron', '--frob').code, 2);
  const out = path.join(scratch('router'), 'app');
  const s = cli('electron', 'stage', '--game', 'example', '--out', out);
  assert.equal(s.code, 0, s.err);
  assert.match(s.out, /staged Fixture Demo 1\.0\.0/);
  assert.match(s.out, /scheme fixturedemo:\/\/app, content 1080 x 720 \(min 720 x 480\)/);
  assert.deepEqual(fs.readdirSync(out).sort(), ['app', 'icon.png', 'main.js', 'package.json', 'window-state.js']);
  assert.equal(cli('electron', 'build', '--help').code, 0);
});

// ---- main.js run against a fake `electron` (C3, C4): the live suite cannot see a non-http(s) URL, Chromium refuses first

// main.js with its `electron` import swapped for globalThis.__fakeElectron, written next to a copy of window-state.js and a
// package.json in a scratch folder; CONSOLE_KIT_MAIN_JS names another main.js to run it through (a mutated copy under os.tmpdir()).
async function loadMain(tag) {
  const src = fs.readFileSync(process.env.CONSOLE_KIT_MAIN_JS ?? path.join(SDK_ELECTRON, 'main.js'), 'utf8');
  const dir = scratch(`main-${tag}`);
  const swapped = src.replace(/import \{([^}]*)\} from 'electron';/, 'const {$1} = globalThis.__fakeElectron;');
  assert.notEqual(swapped, src, 'the electron import was found');
  fs.writeFileSync(path.join(dir, 'main.mjs'), swapped);
  fs.copyFileSync(path.join(SDK_ELECTRON, 'window-state.js'), path.join(dir, 'window-state.js'));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ type: 'module', productName: 'Fake', consoleKit: { scheme: 'fakegame', background: '#000000', aspect: 256 / 240, size: { width: 768, height: 720 }, min: { width: 512, height: 480 } } }));
  fs.writeFileSync(path.join(dir, 'icon.png'), 'not really a png');
  const opened = []; const windows = []; const images = [];
  class FakeWindow {
    constructor(o) { this.options = o; this.handlers = {}; this.webContents = { setWindowOpenHandler: (h) => { this.webContents.openHandler = h; }, on: (n, h) => { this.webContents.nav = h; } }; windows.push(this); }
    setAspectRatio() {} setMenuBarVisibility() {} once() {} on() {} loadURL() {} isDestroyed() { return false; } isMinimized() { return false; } isFullScreen() { return false; }
    getBounds() { return { x: 0, y: 0 }; } getContentSize() { return [768, 720]; } show() {} focus() {} restore() {}
  }
  globalThis.__fakeElectron = {
    app: { setName() {}, setPath() {}, getPath: () => path.join(dir, 'data'), whenReady: () => Promise.resolve(), on() {}, quit() {}, requestSingleInstanceLock: () => true },
    BrowserWindow: Object.assign(FakeWindow, { getAllWindows: () => windows }),
    nativeImage: { createFromBuffer: (b) => { images.push(b.toString()); return { fake: 'image' }; } },
    protocol: { registerSchemesAsPrivileged() {}, handle() {} },
    screen: { getPrimaryDisplay: () => ({ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }), getAllDisplays: () => [{ workArea: { x: 0, y: 0, width: 1920, height: 1080 } }] },
    shell: { openExternal: (u) => { opened.push(u); } },
  };
  await import(`${path.join(dir, 'main.mjs')}?t=${tag}`);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(windows.length, 1, 'main.js made its window');
  return { win: windows[0], opened, images };
}

const NOT_WEB = ['mailto:someone@example.com', 'ftp://example.com/x', 'file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,<b>x</b>', 'smb://host/share', 'tel:123', 'about:blank', '//example.com', ' https://example.com', 'steam://run/1'];

test('C3: main.js sends only http(s) URLs to the system browser, from window.open and from a navigation', async () => {
  const { win, opened } = await loadMain('c3');
  const open = win.webContents.openHandler;
  const nav = win.webContents.nav;
  for (const url of NOT_WEB) {
    assert.deepEqual(open({ url }), { action: 'deny' }, url);
    nav({ preventDefault() {} }, url);
  }
  assert.deepEqual(opened, [], `nothing left the app: ${opened.join(', ')}`);
  for (const url of ['https://example.com/a', 'HTTP://example.com', 'http://localhost:8080/']) {
    open({ url });
    let prevented = false;
    nav({ preventDefault() { prevented = true; } }, url);
    assert.ok(prevented, `${url}: the window stays on the game`);
  }
  assert.equal(opened.length, 6, 'web links go out, once from each path');
  // the game's own origin is not sent out and not cancelled
  let prevented = false;
  nav({ preventDefault() { prevented = true; } }, 'fakegame://app/index.html');
  assert.equal(prevented, false);
  assert.equal(opened.length, 6);
});

test('C4: the window gets the game icon, read from icon.png beside main.js', async () => {
  const { win, images } = await loadMain('c4');
  assert.deepEqual(win.options.icon, { fake: 'image' });
  assert.deepEqual(images, ['not really a png']);
});

// `electron test --game <dir>` points the suite at that game's zips; without it the suite is left to pick game/ or example/ itself.
// A FAKE project root under os.tmpdir() holds a fake Playwright cli that prints what it was given: no app is launched here.
test('electron test: --game <dir> becomes CONSOLE_KIT_GAME (made absolute) and is not passed to Playwright; without it the variable is unset', async () => {
  const fake = await copyFixtureKit();   // a fake project root with a fake Playwright cli that prints what it was given: no app is launched here
  const root = fake.dir;
  const realRoot = fs.realpathSync(root);   // the CLI's cwd is the real path (macOS /var is /private/var)
  fs.mkdirSync(path.join(root, 'node_modules/@playwright/test'), { recursive: true });
  fs.writeFileSync(path.join(root, 'node_modules/@playwright/test/package.json'), '{"name":"@playwright/test","version":"0.0.0"}');
  fs.writeFileSync(path.join(root, 'node_modules/@playwright/test/cli.js'), 'console.log(JSON.stringify({ args: process.argv.slice(2), game: process.env.CONSOLE_KIT_GAME ?? null, root: process.env.CONSOLE_KIT_ROOT ?? null }));\n');
  try {
    const go = (...a) => {
      const r = spawnSync(NODE, [path.join(root, 'bin/fixture-itch'), 'electron', 'test', ...a], { encoding: 'utf8', cwd: root, env: { ...process.env, CONSOLE_KIT_GAME: '' } });
      return { status: r.status, out: r.stdout.trim().startsWith('{') ? JSON.parse(r.stdout.trim().split('\n').pop()) : null, err: r.stderr };
    };
    const plain = go('--grep', 'boot');
    assert.equal(plain.status, 0, plain.err);
    assert.equal(plain.out.game, '', 'no --game: the variable is whatever the caller had (empty here), the suite picks game/ or example/');
    assert.equal(fs.realpathSync(plain.out.root), realRoot, 'the suite is told the kit folder');
    assert.deepEqual(plain.out.args.slice(-2), ['--grep', 'boot']);
    assert.ok(plain.out.args.includes(path.join(SDK_ROOT, 'src/tests/electron/playwright.config.mjs')), 'the SDK\'s own suite config is the one run');
    const withGame = go('--game', 'mygame', '--grep', 'boot');
    assert.equal(withGame.out.game, path.join(realRoot, 'mygame'));
    assert.ok(!withGame.out.args.includes('--game') && !withGame.out.args.includes('mygame'));
    assert.deepEqual(withGame.out.args.slice(-2), ['--grep', 'boot']);
    assert.equal(go('--game=other').out.game, path.join(realRoot, 'other'));
    const both = go('--game', 'x', '--sample');
    assert.equal(both.status, 2);
    assert.match(both.err, /cannot be used together/);
    const bad = go('--game');
    assert.equal(bad.status, 2);
    assert.match(bad.err, /--game needs a folder/);
  } finally { fake.cleanup(); }
});

test('the electron suite takes its game from pickTestGame: CONSOLE_KIT_GAME, else example/ for --sample or the SDK\'s own run, else paths.game', () => {
  const spec = fs.readFileSync(path.join(SDK_ROOT, 'src/tests/electron/electron.spec.mjs'), 'utf8');
  assert.match(spec, /resolveGameFolder\(\{ cwd: PROJECT_ROOT, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, game: pickTestGame\(process\.env, OWN_EXAMPLE\), paths: layeredPaths\(\{ kit, projectRoot: PROJECT_ROOT, env: process\.env \}\) \}\)/);
  assert.match(spec, /OWN_EXAMPLE = path\.resolve\(resolveSampleDir\(KIT_ROOT\)\)/, 'in the kit\'s own repo (no silent fallback any more) the example game is named explicitly');
  assert.doesNotMatch(spec, /path\.join\((?:ROOT|KIT_ROOT|PROJECT_ROOT), 'example'\)/, 'the suite no longer hard-codes example/');
});

test('the desktop app sets no Content-Security-Policy, so a WebAssembly core (binjgb) can compile; if one is ever added it must allow wasm-unsafe-eval', () => {
  // The app is a page served by protocol.handle with no CSP header and no <meta http-equiv>; Chromium then allows WebAssembly.
  // A hardening pass that adds a CSP without 'wasm-unsafe-eval' in script-src would silently break every wasm kit.
  const sources = [
    path.join(SDK_ROOT, 'src/electron/main.js'),
    path.join(SDK_ROOT, 'src/electron/window-state.js'),
    path.join(SDK_ROOT, 'src/electron/electron-builder.config.js'),
    path.join(SDK_ROOT, 'src/build/electron-app.mjs'),
    path.join(SDK_ROOT, 'src/build/single-file.mjs'),
    path.join(SDK_ROOT, 'src/build/inline.mjs'),
  ];
  const csp = /content-security-policy|onHeadersReceived/i;
  for (const f of sources) {
    const src = fs.readFileSync(f, 'utf8');
    if (!csp.test(src)) continue;
    assert.match(src, /wasm-unsafe-eval/, `${path.relative(SDK_ROOT, f)} sets a Content-Security-Policy without 'wasm-unsafe-eval' in script-src: WebAssembly cores would stop working`);
  }
  assert.ok(fs.readFileSync(sources[0], 'utf8').includes('protocol.handle'), 'the scan reads the file that serves the page');
});

// ---- GAP-7: `electron test` checks paths.game by default; --sample names the kit's example/ game
import { parseTestArgs, pickTestGame } from '../../tools/electron/test-options.mjs';

test('electron test args: --game and --sample are ours, the rest goes to Playwright, and the two together are a usage error', () => {
  assert.deepEqual(parseTestArgs(['--grep', 'x']), { rest: ['--grep', 'x'], game: null, sample: false, error: null });
  assert.deepEqual(parseTestArgs(['--sample', '--grep', 'x']), { rest: ['--grep', 'x'], game: null, sample: true, error: null });
  assert.equal(parseTestArgs(['--game', 'g']).game, 'g');
  assert.equal(parseTestArgs(['--game=g']).game, 'g');
  assert.match(parseTestArgs(['--game']).error, /--game needs a folder/);
  assert.match(parseTestArgs(['--game', 'g', '--sample']).error, /cannot be used together/);
  assert.match(parseTestArgs(['--sample', '--game=g']).error, /cannot be used together/);
});

test('electron test game choice: CONSOLE_KIT_GAME wins; example/ only for --sample or the SDK\'s own run; a kit repo gets paths.game (null)', () => {
  assert.equal(pickTestGame({ CONSOLE_KIT_ROOT: '/k', CONSOLE_KIT_GAME: '/g' }, '/ex'), '/g');
  assert.equal(pickTestGame({ CONSOLE_KIT_ROOT: '/k', CONSOLE_KIT_SAMPLE: '1' }, '/ex'), '/ex');
  assert.equal(pickTestGame({}, '/ex'), '/ex', 'no CONSOLE_KIT_ROOT: the SDK\'s fixture run');
  assert.equal(pickTestGame({ CONSOLE_KIT_ROOT: '/k' }, '/ex'), null, 'a kit repo without --sample uses paths.game');
});

test('electron test --sample: CONSOLE_KIT_SAMPLE=1 reaches the Playwright cli, and without it the variable is unset', async () => {
  const fake = await copyFixtureKit();
  const root = fake.dir;
  fs.mkdirSync(path.join(root, 'node_modules/@playwright/test'), { recursive: true });
  fs.writeFileSync(path.join(root, 'node_modules/@playwright/test/package.json'), '{"name":"@playwright/test","version":"0.0.0"}');
  fs.writeFileSync(path.join(root, 'node_modules/@playwright/test/cli.js'), 'console.log(JSON.stringify({ args: process.argv.slice(2), sample: process.env.CONSOLE_KIT_SAMPLE ?? null, game: process.env.CONSOLE_KIT_GAME ?? null }));\n');
  try {
    const go = (...a) => {
      const { CONSOLE_KIT_SAMPLE, ...clean } = process.env;
      const r = spawnSync(NODE, [path.join(root, 'bin/fixture-itch'), 'electron', 'test', ...a], { encoding: 'utf8', cwd: root, env: { ...clean, CONSOLE_KIT_GAME: '' } });
      return { status: r.status, out: JSON.parse(r.stdout.trim().split('\n').pop()) };
    };
    const withSample = go('--sample', '--grep', 'boot');
    assert.equal(withSample.status, 0);
    assert.equal(withSample.out.sample, '1');
    assert.ok(!withSample.out.args.includes('--sample'), '--sample is ours, not Playwright\'s');
    assert.deepEqual(withSample.out.args.slice(-2), ['--grep', 'boot']);
    assert.equal(go('--grep', 'boot').out.sample, null, 'without --sample nothing is set');
  } finally { fake.cleanup(); }
});
