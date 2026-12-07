// main.js: the desktop app's Electron main process (conventions electron.md E1 to E6, E10). A thin shell around the
// single-file build: it serves app/index.html over the game's own secure scheme, <scheme>://app/, never from a path on
// disk (E1), with the renderer locked down and no preload (E5). No game logic lives here.
//
// Its settings come from the package.json the build writes next to it (src/build/electron-app.mjs), from the game's
// build-config.json: productName (desktop.appName) and consoleKit { scheme, background, size, min, aspect }.
//
// Test hooks, read only when CONSOLE_KIT_TEST=1: CONSOLE_KIT_USER_DATA points the data folder at a temp folder, and the
// single-instance lock is off so a test can launch twice in a row. Nothing else changes under test.

import { app, BrowserWindow, nativeImage, protocol, screen, shell } from 'electron';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { restore, track } from './window-state.js';

const DIR = import.meta.dirname;
const PKG = JSON.parse(readFileSync(path.join(DIR, 'package.json'), 'utf8'));
const OPTS = PKG.consoleKit;

// FIXED FOREVER once a desktop build is public (E4). The save is the page's localStorage: it belongs to the origin
// SCHEME://HOST and lives in the data folder named APP_NAME (~/Library/Application Support/<APP_NAME> on a Mac,
// %APPDATA%\<APP_NAME> on Windows). Changing SCHEME, HOST or APP_NAME opens every player's next launch on an empty save.
// They come from build-config.json desktop.scheme and desktop.appName; desktop.appId (the packaging's appId, how macOS
// and Windows know the app) is fixed the same way. Rename only before the first release.
const SCHEME = OPTS.scheme;
const HOST = 'app';
const APP_NAME = PKG.productName;

const ORIGIN = `${SCHEME}://${HOST}`;
const INDEX = path.join(DIR, 'app', 'index.html');
const ICON = path.join(DIR, 'icon.png');
const IS_TEST = process.env.CONSOLE_KIT_TEST === '1';
const isWeb = (url) => /^https?:\/\//i.test(url);

// E2: privileged before ready, or the scheme is neither standard nor secure and localStorage is unreliable again.
protocol.registerSchemesAsPrivileged([{
  scheme: SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
}]);

// The app's name and data folder, before anything touches storage (reading userData first would make the default one).
app.setName(APP_NAME);
app.setPath('userData', IS_TEST && process.env.CONSOLE_KIT_USER_DATA ? process.env.CONSOLE_KIT_USER_DATA : path.join(app.getPath('appData'), APP_NAME));

let win = null;

// Only http(s) ever leaves the app, and only to the system browser (E3).
function openExternal(url) {
  if (isWeb(url)) shell.openExternal(url);
}

function createWindow() {
  const dir = app.getPath('userData');
  const bounds = restore(dir, OPTS, screen);
  win = new BrowserWindow({
    ...bounds,
    useContentSize: true,
    minWidth: OPTS.min.width,
    minHeight: OPTS.min.height,
    title: APP_NAME,
    icon: nativeImage.createFromBuffer(readFileSync(ICON)),   // the game's icon on the window (Windows and Linux; macOS uses the app's own)
    backgroundColor: OPTS.background,                // the game's colour: no white frame before the page paints (E6)
    show: false,
    autoHideMenuBar: true,                           // Windows: no menu bar over the game (macOS keeps its app menu)
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },   // E5, no preload
  });
  win.setAspectRatio(OPTS.aspect);                   // the window keeps the picture's shape
  if (process.platform !== 'darwin') win.setMenuBarVisibility(false);
  track(win, dir);

  // E3: a link the page opens goes to the system browser; the window never leaves the game.
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith(`${ORIGIN}/`)) { event.preventDefault(); openExternal(url); }
  });

  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  win.loadURL(`${ORIGIN}/index.html`);
}

// E6: one running copy; a second launch brings the first window forward. Off under test.
if (!IS_TEST && !app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  app.whenReady().then(() => {
    // E2: every path on the scheme answers with the one inlined page; it has no sub-resources.
    let html = null;
    protocol.handle(SCHEME, () => {
      if (html === null) html = readFileSync(INDEX);
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    });
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });   // macOS: the Dock icon reopens it
  });

  // Windows: closing the window quits. macOS: the app stays in the Dock until Cmd+Q.
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
