/**
 * electron-app.mjs — the desktop app's own folder: what electron-builder packs into app.asar (electron.md E7, E10).
 *
 * appPackage(config, { kit, description }) → the package.json object for the app folder (pure):
 *   name (the slug), productName (desktop.appName), version, description, main 'main.js', type 'module', private,
 *   and consoleKit { scheme, background, aspect, size, min }: what src/electron/main.js reads at launch. aspect is the
 *   picture's width / height as the kit's aspects table gives it (null → kit.display width / height, a number → that
 *   ratio); size is the content at 3× the picture's height and min at 2×, but never under 720 and 480 high: the start and
 *   about screens need that much room whatever the picture's size.
 * stageApp({ root, gameDir, kit, dir, singleFile?, icon? }) → { dir, files, pkg }
 *   Writes <dir>/main.js and window-state.js (copied from the SDK's src/electron/), <dir>/app/index.html (the single file, byte
 *   for byte: dist/single-file/<slug>.html unless singleFile names another), <dir>/icon.png (the game's 1024 icon that
 *   `build icon` wrote, dist/electron/build/icon.png unless icon names another; main.js sets it on the window,
 *   electron.md's asset table) and <dir>/package.json. Nothing else: no
 *   node_modules, no source. `dir` must be absolute and new or empty, so nothing old is mixed in; put it under
 *   os.tmpdir(), never on the shared project folder. Throws ElectronAppError when the single file is missing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { configFor } from './config.mjs';
import { namesFor, iconNames } from './names.mjs';
import { ELECTRON_SHELL_DIR } from './layout.mjs';
import { APP_FILES } from '../electron/electron-builder.config.js';

export { ElectronAppError, SHELL_FILES, APP_FILES, appPackage, stageApp };

class ElectronAppError extends Error {}

const SHELL_FILES = Object.freeze(['main.js', 'window-state.js']);
const MIN_HEIGHT = { size: 720, min: 480 };
// "a" or "an" before the console's name: a vowel, or a letter spoken with one (an "FM", an "SNES"...)
const article = (name) => (/^[AEIOU]|^[FHLMNRSX][A-Z]/.test(name) ? 'an' : 'a');

function appPackage(config, { kit, description } = {}) {
  const { width, height, aspects } = kit.display;
  const ratio = aspects[config.display?.aspect] ?? aspects[kit.display.defaultAspect];
  const aspect = ratio ?? width / height;
  const at = (n, floor) => { const h = Math.max(height * n, floor); return { width: Math.round(h * aspect), height: h }; };
  const d = config.desktop;
  if (!d?.scheme || !d.appName) throw new ElectronAppError('the config has no desktop.scheme or desktop.appName (no title or slug to derive them from)');
  return {
    name: config.slug,
    productName: d.appName,
    version: config.version,
    description: description ?? `${config.title}, ${article(kit.name)} ${kit.name} game`,
    main: 'main.js',
    type: 'module',
    private: true,
    consoleKit: { scheme: d.scheme, background: d.background, aspect, size: at(3, MIN_HEIGHT.size), min: at(2, MIN_HEIGHT.min) },
  };
}

function stageApp({ root, projectRoot = root, gameDir, kit, dir, singleFile = null, icon = null }) {
  if (!dir || !path.isAbsolute(dir)) throw new ElectronAppError(`stageApp: dir must be an absolute path, got ${JSON.stringify(dir)}`);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw new ElectronAppError(`stageApp: ${dir} is not empty`);
  const { config } = configFor(kit).loadConfig(gameDir, { harnessRoot: root, projectRoot });
  const single = singleFile ?? path.resolve(projectRoot, namesFor(kit).outputNames(config, { projectRoot }).singleFile);
  if (!fs.existsSync(single)) throw new ElectronAppError(`${single} does not exist: build it first (${kit.command} build single)`);
  const iconFile = icon ?? path.resolve(projectRoot, iconNames(config, { projectRoot }).electron.file);
  if (!fs.existsSync(iconFile)) throw new ElectronAppError(`${iconFile} does not exist: build it first (${kit.command} build icon)`);
  fs.mkdirSync(path.join(dir, 'app'), { recursive: true });
  fs.copyFileSync(iconFile, path.join(dir, 'icon.png'));
  for (const f of SHELL_FILES) fs.copyFileSync(path.join(ELECTRON_SHELL_DIR, f), path.join(dir, f));
  fs.copyFileSync(single, path.join(dir, 'app/index.html'));
  const pkg = appPackage(config, { kit });
  fs.writeFileSync(path.join(dir, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
  return { dir, files: [...APP_FILES], pkg, config };
}
