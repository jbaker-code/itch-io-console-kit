/**
 * electron.spec.mjs — the desktop app for real (conventions electron.md E1 to E9), built from the fixture console through the SDK. Playwright's `_electron` launches the
 * packaged app for this Mac's arch, unzipped from dist/electron/<slug>-<version>-mac-<arch>.zip with `ditto -x -k` into a
 * folder under the OS temp dir (no quarantine flag: it was never downloaded), with CONSOLE_KIT_TEST=1 and CONSOLE_KIT_USER_DATA
 * pointing at a fs.mkdtempSync folder (T19), so the real data folder is never touched.
 *
 *   boot     the start screen, no page or console errors; the page at <scheme>://app/index.html, origin <scheme>://app,
 *            a secure context with no Node in it; webPreferences locked down; the window's name, colour and sizes
 *   save     the volume key's choice (the shell's one localStorage record) survives a quit and relaunch with the same
 *            data folder, and is gone with a fresh one
 *   links    the about screen's repository link reaches shell.openExternal (stubbed in the main process) and the window
 *            stays on the game; navigating to http(s) is cancelled and sent outside; to file: cancelled and sent nowhere
 *   folder   without CONSOLE_KIT_USER_DATA the data folder is <appData>/<desktop.appName> (a throwaway home through
 *            CFFIXED_USER_HOME), and nothing is made there under any other name
 *   single   without CONSOLE_KIT_TEST the single-instance lock is on: a second launch exits and the first keeps its window
 *   zips     each zip in dist/electron/: one folder, the app binary, app.asar holding exactly the shell, the single file
 *            and package.json, README.txt equal to notices.mjs's for that OS and arch, every licence file where it belongs.
 *            A zip that is not built is skipped by name ("not built"), never passed.
 *
 * The suite runs against a kit folder: CONSOLE_KIT_ROOT (the CLI's `electron test` sets it), else the fixture kit's scratch copy that
 * `node src/tests/electron/lib/build-fixture-zips.mjs` (the pretest:electron step) builds under os.tmpdir()/itch-io-console-kit/fixture-kit/.
 * It checks the zips of the game folder the build uses (paths.game): CONSOLE_KIT_GAME=<dir>, or the CLI's `electron test --game <dir>`,
 * names another one; `electron test --sample` (CONSOLE_KIT_SAMPLE=1) checks the kit's example/ game.
 * CONSOLE_KIT_ELECTRON_DIST=<dir> reads the zips from <dir> instead of dist/electron/ (to point the suite at a broken copy).
 */

import { test, expect, _electron } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { configFor } from '../../build/config.mjs';
import { listGameFolder, resolveGameFolder } from '../../build/game-folder.mjs';
import { namesFor, DESKTOP_TARGETS } from '../../build/names.mjs';
import { buildNotices } from '../../build/notices.mjs';
import { loadKit } from '../../kit/load-kit.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { planZip, assertZipContains, inspectAsar, readFromZip, listZip } from '../../build/electron-package.mjs';
import { appPackage } from '../../build/electron-app.mjs';
import { place, FRAME } from '../../electron/window-state.js';
import { scratchRoot, scratchDir } from '../../build/scratch-root.mjs';
import { resolveSampleDir } from '../../build/layout.mjs';
import { pickTestGame } from '../../tools/electron/test-options.mjs';
import { layeredPaths } from '../../tools/lib/router-kit.mjs';

const KIT_ROOT = process.env.CONSOLE_KIT_ROOT ? path.resolve(process.env.CONSOLE_KIT_ROOT) : path.join(scratchRoot(SDK_ROOT), 'fixture-kit');
const PROJECT_ROOT = process.env.CONSOLE_KIT_PROJECT ? path.resolve(process.env.CONSOLE_KIT_PROJECT) : KIT_ROOT;
const { kit } = await loadKit({ kitFile: path.join(KIT_ROOT, 'src/kit.mjs'), root: KIT_ROOT, projectRoot: PROJECT_ROOT });
const { loadConfig } = configFor(kit);
const { outputNames } = namesFor(kit);
const REPO_URL = kit.repoUrl;
// the same folder the build picks (paths.game, through the layered config: a rung-3 paths.game needs no --game); the kit's example/ game only under `electron test --sample` (CONSOLE_KIT_SAMPLE=1) or the SDK's own fixture run
// (no CONSOLE_KIT_ROOT, the zips built from example/); CONSOLE_KIT_GAME=<dir> (`<command> electron test --game <dir>`) names another
const OWN_EXAMPLE = path.resolve(resolveSampleDir(KIT_ROOT));
const GAME = resolveGameFolder({ cwd: PROJECT_ROOT, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, game: pickTestGame(process.env, OWN_EXAMPLE), paths: layeredPaths({ kit, projectRoot: PROJECT_ROOT, env: process.env }) }).dir;
// projectRoot as the build passes it, so the project's itch-io-kit.cfg is read (found by the stranger suite: without it the zip name came from the ROM, not the configured title)
const { config, harnessVersion } = loadConfig(GAME, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
const LISTING = listGameFolder(GAME, { kit });
const D = config.desktop;
const SINGLE = path.join(PROJECT_ROOT, outputNames(config).singleFile);
const DIST = process.env.CONSOLE_KIT_ELECTRON_DIST ? path.resolve(process.env.CONSOLE_KIT_ELECTRON_DIST) : path.join(PROJECT_ROOT, 'itch-io-kit/dist/electron');
const zipOf = (os_, arch) => path.join(DIST, path.basename(outputNames(config, { os: os_, arch }).desktopZip));
const HOST = { os: 'mac', arch: process.arch };
const UI_KEY = `${kit.shell.storagePrefix}:${config.slug}:ui:v1`;
const pkgOpts = appPackage(config, { kit }).consoleKit;
const VOLUME = config.shell.volume;   // the kit schema's default master gain

const TMP = fs.realpathSync(os.tmpdir());
const mine = [];
const scratch = (name) => { const d = fs.mkdtempSync(path.join(scratchDir(PROJECT_ROOT, 'electron-tests'), `${name}-`)); mine.push(d); return d; };

let EXE = null;
test.beforeAll(() => {
  expect(process.platform, 'the desktop suite runs the macOS app; the Windows zips are only read').toBe('darwin');
  const zip = zipOf(HOST.os, HOST.arch);
  expect(fs.existsSync(zip), `${zip} is not built: run npm run pretest:electron (or \`${kit.command} electron build --os mac\`) first`).toBe(true);
  const dir = scratch('app');
  execFileSync('ditto', ['-x', '-k', zip, dir]);
  const folder = outputNames(config, HOST).desktopFolder;
  EXE = path.join(dir, folder, `${D.appName}.app`, 'Contents/MacOS', D.appName);
  expect(fs.existsSync(EXE), `the packaged binary ${EXE}`).toBe(true);
});
test.afterAll(() => {
  for (const d of mine) if (d.startsWith(TMP + path.sep)) fs.rmSync(d, { recursive: true, force: true });
});

// Launch the app. env: extra variables (undefined removes one). Returns the app, its first window and the errors seen.
async function launch({ userData = scratch('ud'), env = {} } = {}) {
  const full = { ...process.env, CONSOLE_KIT_TEST: '1', CONSOLE_KIT_USER_DATA: userData, ...env };
  for (const k of Object.keys(full)) if (full[k] === undefined) delete full[k];
  const app = await _electron.launch({ executablePath: EXE, args: [], env: full, timeout: 60_000 });
  const page = await app.firstWindow({ timeout: 60_000 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console error: ${m.text()}`); });
  await expect.poll(() => page.evaluate(() => typeof window.__consoleKit), { message: 'window.__consoleKit never appeared', timeout: 30_000 }).toBe('object');
  return { app, page, errors, userData };
}
const screen = (page) => page.evaluate(() => window.__consoleKit.screen());

// Playwright's click waits for the target to be "stable": the same box on two consecutive animation frames. While the
// macOS screen is locked, Electron (like headless Chromium) delivers no animation frame for a long time after a window
// opens (observed here: the first one arrives about 30 s in, then 60 per second; `CGSSessionScreenIsLocked = Yes` in
// `ioreg -n Root -d1`), so a click made right after launch waits out its 30 s timeout although the page is fine. That is
// the machine, not the app, so `links` waits for the frames first, with a budget that covers it, and clicks normally
// (actionability checks stay on). The click still has to reach shell.openExternal for the test to pass.
async function animationFramesFlowing(page, budgetMs = 90_000) {
  const flowing = await page.evaluate((ms) => new Promise((done) => {
    const timer = setTimeout(() => done(false), ms);
    requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(timer); done(true); }));
  }), budgetMs);
  expect(flowing, `no animation frames within ${budgetMs} ms: the window is not being drawn (a locked screen holds them back; see animationFramesFlowing)`).toBe(true);
}
const firstWin = (app, fn) => app.evaluate(({ BrowserWindow }, src) => (0, eval)(`(${src})`)(BrowserWindow.getAllWindows()[0]), fn.toString());

test('boot: the start screen with no errors, at <scheme>://app, renderer locked down, the app named and coloured from the config', async () => {
  const l = await launch();
  try {
    await expect(l.page.getByTestId('start-title')).toHaveText(config.title);
    await expect(l.page.getByTestId('start-button')).toBeVisible();
    expect((await screen(l.page)).name).toBe('start');
    const where = await l.page.evaluate(() => ({ href: location.href, origin: location.origin, secure: window.isSecureContext, require: typeof require, process: typeof process, title: document.title }));
    expect(where).toEqual({ href: `${D.scheme}://app/index.html`, origin: `${D.scheme}://app`, secure: true, require: 'undefined', process: 'undefined', title: config.title });
    const prefs = await firstWin(l.app, (w) => { const p = w.webContents.getLastWebPreferences(); return { contextIsolation: p.contextIsolation, nodeIntegration: p.nodeIntegration, sandbox: p.sandbox, preload: p.preload ?? null }; });
    expect(prefs).toEqual({ contextIsolation: true, nodeIntegration: false, sandbox: true, preload: null });
    const win = await firstWin(l.app, (w) => ({ bg: w.getBackgroundColor(), content: w.getContentSize(), min: w.getMinimumSize(), menu: w.isMenuBarVisible() }));
    expect(win.bg.toLowerCase()).toBe(D.background.toLowerCase());
    // a fresh data folder opens at the kit's default size, or as big as the display allows at the picture's shape
    const area = await l.app.evaluate(({ screen }) => screen.getPrimaryDisplay().workArea);
    const want = place({ saved: {}, size: pkgOpts.size, min: pkgOpts.min, aspect: pkgOpts.aspect, primary: { ...area, height: area.height - FRAME } });
    expect(win.content, `content size on a ${area.width} x ${area.height} work area`).toEqual([want.width, want.height]);
    expect(Math.abs(win.content[0] / win.content[1] - pkgOpts.aspect), 'the picture\'s shape').toBeLessThan(0.01);
    expect(win.min[0] >= pkgOpts.min.width && win.min[1] >= pkgOpts.min.height, `minimum ${win.min} holds ${pkgOpts.min.width} x ${pkgOpts.min.height}`).toBe(true);
    const facts = await l.app.evaluate(({ app }) => ({ name: app.getName(), userData: app.getPath('userData'), packaged: app.isPackaged, lock: app.hasSingleInstanceLock() }));
    expect(facts).toEqual({ name: D.appName, userData: l.userData, packaged: true, lock: false });
    // let the start screen sit for a moment: an error thrown after the first paint counts too
    await l.page.waitForTimeout(500);
    expect(l.errors, l.errors.join('\n')).toEqual([]);
  } finally { await l.app.close(); }
});

test('touch: the desktop app never shows the touch pad, not even with touch input switched on and features.touchControls on', async () => {
  expect(config.features.touchControls, 'the fixture\'s example sets nothing and the schema default is on (auto-show), so only the browser-vs-app gate can keep the pad away').toBe(true);
  const l = await launch();
  try {
    // emulate touch hardware (navigator.maxTouchPoints > 0) and reload, so the touch check passes and only the wrapper check can keep the pad away
    const cdp = await l.page.context().newCDPSession(l.page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await l.page.reload();
    await expect.poll(() => l.page.evaluate(() => typeof window.__consoleKit), { timeout: 30_000 }).toBe('object');
    const facts = await l.page.evaluate(() => ({ points: navigator.maxTouchPoints, platform: window.__consoleKit.screen().platform, touch: window.__consoleKit.screen().touch, layer: document.getElementById('console-kit-touch').innerHTML, hidden: document.getElementById('console-kit-touch').hidden }));
    expect(facts.points, 'the control: touch is reported to the page').toBeGreaterThan(0);
    expect(facts, 'the wrapper has no preload, so platform.provided is false here: the user agent and scheme checks keep the pad away').toMatchObject({ touch: null, layer: '', hidden: true });
    await l.page.evaluate(() => window.__consoleKit.startGame());
    await expect(l.page.locator('[data-touch]')).toHaveCount(0);
    expect(l.errors, l.errors.join('\n')).toEqual([]);
  } finally { await l.app.close(); }
});

test('save: the volume choice survives a quit and relaunch with the same data folder, and a fresh folder starts clean', async () => {
  const userData = scratch('ud-save');
  const a = await launch({ userData });
  try {
    expect((await screen(a.page)).volume).toBe(VOLUME);
    await a.page.keyboard.press('KeyM');
    await expect.poll(() => screen(a.page).then((s) => s.volume)).toBe(VOLUME / 2);
    expect(JSON.parse(await a.page.evaluate((k) => localStorage.getItem(k), UI_KEY))).toEqual({ volume: 0.5 });
    // the window state rides along too: the smallest window, near the work area's top left so it fits even a small display
    const a0 = await a.app.evaluate(({ screen }) => screen.getPrimaryDisplay().workArea);
    await a.app.evaluate(({ BrowserWindow }, p) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(p.w, p.h); w.setPosition(p.x, p.y); }, { w: pkgOpts.min.width, h: pkgOpts.min.height, x: a0.x + 30, y: a0.y + 4 });
    expect(a.errors, a.errors.join('\n')).toEqual([]);
  } finally { await a.app.close(); }
  expect(fs.existsSync(path.join(userData, 'window-state.json')), 'window-state.json written on close').toBe(true);
  const savedState = JSON.parse(fs.readFileSync(path.join(userData, 'window-state.json'), 'utf8'));
  expect([savedState.width, savedState.height], 'the content size was saved').toEqual([pkgOpts.min.width, pkgOpts.min.height]);
  const b = await launch({ userData });
  try {
    expect((await screen(b.page)).volume, 'remembered across the relaunch').toBe(VOLUME / 2);
    const w = await firstWin(b.app, (x) => ({ content: x.getContentSize(), pos: x.getPosition() }));
    const area = await b.app.evaluate(({ screen }) => screen.getPrimaryDisplay().workArea);
    const back = place({ saved: savedState, size: pkgOpts.size, min: pkgOpts.min, aspect: pkgOpts.aspect, primary: { ...area, height: area.height - FRAME }, displays: [area] });
    expect(w.content, 'the window size came back').toEqual([back.width, back.height]);
    expect(back.x, 'the saved place is on the display').toBe(savedState.x);
    expect(w.pos, 'and its place').toEqual([savedState.x, savedState.y]);
    expect(await b.page.evaluate(() => location.origin)).toBe(`${D.scheme}://app`);
    expect(b.errors, b.errors.join('\n')).toEqual([]);
  } finally { await b.app.close(); }
  const c = await launch();
  try {
    expect((await screen(c.page)).volume, 'a fresh data folder has no save').toBe(VOLUME);
    expect(JSON.parse(await c.page.evaluate((k) => localStorage.getItem(k), UI_KEY)), 'only the empty record the shell writes at boot').toEqual({});
  } finally { await c.app.close(); }
});

test('links: the about screen link goes to shell.openExternal, the window stays on the game; navigation off the scheme is cancelled', async () => {
  const l = await launch();
  try {
    await l.app.evaluate(({ shell }) => {
      globalThis.__opened = [];
      shell.openExternal = async (url) => { globalThis.__opened.push(url); };
    });
    const opened = () => l.app.evaluate(() => globalThis.__opened);
    await l.page.keyboard.press('KeyI');
    await expect(l.page.getByTestId('about-panel')).toBeVisible();
    await animationFramesFlowing(l.page);
    await l.page.locator(`a[href="${REPO_URL}"]`).first().click();
    await expect.poll(opened).toEqual([REPO_URL]);
    // a window the handler let through takes a moment to appear: give it one, then count in the main process too
    const opener = l.app.waitForEvent('window', { timeout: 2_000 }).then(() => 'a second window opened', () => null);
    expect(await opener, 'no second window').toBe(null);
    expect(await l.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length), 'no second window').toBe(1);
    expect(l.app.windows().length, 'no second window').toBe(1);
    expect(l.page.url()).toBe(`${D.scheme}://app/index.html`);
    await expect(l.page.getByTestId('about-panel')).toBeVisible();

    await l.page.evaluate(() => { location.href = 'https://example.com/elsewhere'; });
    await expect.poll(opened).toEqual([REPO_URL, 'https://example.com/elsewhere']);
    await l.page.evaluate(() => { location.href = 'file:///etc/hosts'; });
    await l.page.waitForTimeout(500);
    // Chromium itself refuses a file: URL from a secure scheme and says so on the console: that refusal is the expected outcome
    const refused = 'console error: Not allowed to load local resource: file:///etc/hosts';
    if (l.errors.at(-1) === refused) l.errors.pop();
    expect(await opened(), 'a file: link is never opened').toEqual([REPO_URL, 'https://example.com/elsewhere']);
    expect(l.page.url(), 'still on the game').toBe(`${D.scheme}://app/index.html`);
    expect(await l.page.evaluate(() => typeof window.__consoleKit)).toBe('object');
    expect(l.errors, l.errors.join('\n')).toEqual([]);
  } finally { await l.app.close(); }
});

test('folder: without CONSOLE_KIT_USER_DATA the save lives in <appData>/<desktop.appName> (a throwaway home)', async () => {
  const home = scratch('home');
  const l = await launch({ env: { CONSOLE_KIT_USER_DATA: undefined, CFFIXED_USER_HOME: home } });
  try {
    const p = await l.app.evaluate(({ app }) => ({ appData: app.getPath('appData'), userData: app.getPath('userData') }));
    const inHome = (p_) => path.join(fs.realpathSync(path.dirname(path.dirname(p_))), path.basename(path.dirname(p_)), path.basename(p_));
    expect(inHome(p.appData).startsWith(home), `appData ${p.appData} should be inside the throwaway home ${home}`).toBe(true);
    expect(fs.realpathSync(p.userData)).toBe(path.join(home, 'Library/Application Support', D.appName));
    await l.page.keyboard.press('KeyM');
    await expect.poll(() => screen(l.page).then((s) => s.volume)).toBe(VOLUME / 2);
  } finally { await l.app.close(); }
  expect(fs.existsSync(path.join(home, 'Library/Application Support', D.appName, 'Local Storage')), 'the save is in that folder').toBe(true);
  // (macOS's own CrashReporter folder may appear beside it; no other folder named after the app may)
  const made = fs.readdirSync(path.join(home, 'Library/Application Support')).filter((f) => !f.startsWith('.') && f !== 'CrashReporter');
  expect(made, 'and no other app folder was made (Electron, the slug, the scheme)').toEqual([D.appName]);
});

test('single instance: without CONSOLE_KIT_TEST a second launch exits and the first keeps its one window', async () => {
  const home = scratch('home-single');
  const env = { CONSOLE_KIT_TEST: undefined, CONSOLE_KIT_USER_DATA: undefined, CFFIXED_USER_HOME: home };
  const first = await launch({ env });
  try {
    expect(await first.app.evaluate(({ app }) => app.hasSingleInstanceLock())).toBe(true);
    const childEnv = { ...process.env, CFFIXED_USER_HOME: home };
    delete childEnv.CONSOLE_KIT_TEST; delete childEnv.CONSOLE_KIT_USER_DATA;
    const second = spawn(EXE, [], { env: childEnv, stdio: 'ignore' });
    const code = await new Promise((resolve) => {
      const t = setTimeout(() => { second.kill(); resolve('still running after 20 s'); }, 20_000);
      second.on('exit', (c) => { clearTimeout(t); resolve(c); });
    });
    expect(code, 'the second copy quits').toBe(0);
    expect(first.app.windows().length).toBe(1);
    expect(first.page.url()).toBe(`${D.scheme}://app/index.html`);
  } finally { await first.app.close(); }
});

for (const t of DESKTOP_TARGETS) {
  test(`zip ${t.os}-${t.arch}: one folder, the app, app.asar, README.txt and every licence file`, async () => {
    const zip = zipOf(t.os, t.arch);
    test.skip(!fs.existsSync(zip), `${path.basename(zip)} not built (${kit.command} electron build --os ${t.os}): SKIPPED, NOT PASSED`);
    const plan = planZip({ root: KIT_ROOT, gameDir: GAME, kit, config, harnessVersion, listing: LISTING, os: t.os, arch: t.arch });
    expect(assertZipContains(zip, plan.expect)).toEqual([]);
    expect(await inspectAsar(zip, plan.asar, { single: SINGLE, version: config.version, kit, projectRoot: PROJECT_ROOT })).toEqual([]);
    // #1019: every licence file is in a licenses/ folder (beside the README, and inside the app folder on Windows), none loose at either root
    const names = listZip(zip);
    const looseLicence = (p) => /^(LICENSE|NOTICE|OFL|COPYING)/i.test(path.posix.basename(p)) && !/\/licenses\//.test(p) && p.split('/').length <= (t.os === 'mac' ? 2 : 3);
    expect(names.filter(looseLicence), 'no licence file loose in the zip folder or beside the exe').toEqual([]);
    expect(names).toContain(`${plan.folder}/licenses/NOTICE.console-kit.txt`);
    const readme = readFromZip(zip, `${plan.folder}/README.txt`).toString('utf8');
    expect(readme).toBe(buildNotices({ root: KIT_ROOT, gameDir: GAME, listing: LISTING, config, harnessVersion, target: 'electron', os: t.os, arch: t.arch, kit }).readme);
    if (t.os === 'mac') {
      expect(readme).toContain('System Settings -> Privacy & Security');
      expect(readme).toContain('Open Anyway');
      expect(readme).toContain(`xattr -dr com.apple.quarantine "${D.appName}.app"`);
      expect(readme).toContain('arm64 = Apple Silicon M-series, x64 = Intel');
    } else {
      expect(readme).toContain('"More info" -> "Run anyway"');
      expect(readme).toContain('x64 = most PCs, arm64 = Windows on ARM');
    }
    // Electron's own licences are the release's, byte for byte (on Windows next to the exe, on macOS beside the README)
    const lic = readFromZip(zip, plan.expect.find((p) => p.endsWith('/LICENSE.electron.txt'))).toString('utf8');
    expect(lic).toMatch(/Copyright \(c\) Electron contributors/);
    expect(readFromZip(zip, plan.expect.find((p) => p.endsWith('/LICENSES.chromium.html'))).length).toBeGreaterThan(1_000_000);
  });
}
