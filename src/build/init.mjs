/**
 * init.mjs — the one-command project setup: `<command> init` scaffolds a consumer project, never overwriting anything.
 *
 * planInit({ kit, command, projectRoot, paths, legacyFile, withScripts }) → { actions[], romPresent }
 *   Reads the project folder only; nothing is written. Each action is { kind, file, status, note?, ... }:
 *     kind    'config' | 'folder' | 'note' | 'about' | 'privacy' | 'listing' | 'icon' | 'gitignore' | 'scripts'
 *     status  'write'  the file (or folder) is new and gets written
 *             'append' (.gitignore, package.json) the file exists and gets lines added; `lines` / `scripts` say which
 *             'skip'   it is already there (or cannot be written safely): `note` says why; nothing is touched
 *   Files written: itch-io-kit.cfg (the project root: the resolver's rung 2, seeded from the SDK and kit defaults, `_comment` keys explain what to fill),
 *   <paths.game>/ with README.md (the ROM goes here), about.md, privacy-policy.txt, itch-listing.md (the listing template, filled from the defaults),
 *   an icon (icon.svg / icon.png), and .gitignore lines. With `withScripts` also the npm scripts in package.json (created if absent).
 *   A role the game folder already has in any accepted name (privacy-policy.md, icon.png, ...) counts as present.
 * applyInit(plan) → the same actions, with the files written. Creates folders on the way; a file is written with the `wx` flag, so a race cannot overwrite.
 * INIT_SCRIPTS(command) → { name: command-line }   the npm scripts --with-scripts adds.
 * GITIGNORE_LINES(paths, projectRoot) → [string]   the lines init adds to .gitignore.
 *
 * The kit supplies the starter texts and the placeholder icon through the optional manifest field `init` ({ about, privacy, icon }: text, text, a path relative to kit.root);
 * a missing piece falls back to a neutral SDK starter (and the SDK's cartridge icon). Console facts never live here.
 * Init never edits package.json unless asked (--with-scripts), never runs from an install hook, and never overwrites a file or a script.
 */
import fs from 'node:fs';
import path from 'node:path';
import { CFG_FILE, sdkDefaults, deepMerge } from './kit-config.mjs';
import { fillTemplate } from './itch-listing.mjs';
import { ITCH_LISTING_TEMPLATE, FALLBACK_ICON } from './layout.mjs';
import { pickupFor, hasRom } from './game-folder.mjs';

export { planInit, applyInit, INIT_SCRIPTS, GITIGNORE_LINES, InitError, SDK_STARTERS };

class InitError extends Error {}

// the neutral starters used when the kit supplies none; every <…> is left for the developer and the doctor warns while any is there
const SDK_STARTERS = Object.freeze({
  about: '<Product Name> is <one or two sentences: what the game is and who made it>.\n\n<A paragraph on how to play, or what is in it.>\n',
  privacy: 'Privacy policy for <Product Name> (dated <YYYY-MM-DD>).\n\nThis game collects <nothing | say exactly what>. It runs in your browser or in the desktop app and keeps <its settings and save | say what> on your own device.\n\nContact: <your email>.\n',
  romNote: (exts) => `Put your game's ROM (${exts}) in this folder.\n\nExactly one ROM. The project's settings live in itch-io-kit.cfg at the project root.\nAbout text, a privacy policy, an icon and an itch page text can sit here too (about.md, privacy-policy.txt, icon.png or icon.svg, itch-listing.md).\nThis note is not shipped.\n`,
});

const INIT_SCRIPTS = (command) => Object.freeze({
  dist: `${command} build all`,
  'dist:itch': `${command} build itch`,
  'dist:single': `${command} build single`,
  'dist:electron': `${command} build electron`,
  'dist:mac': `${command} build electron --os mac`,
  'dist:win': `${command} build electron --os win`,
  'dist:check': `${command} build check`,
  'dist:verify': `${command} itch verify`,
});

const toPosix = (p) => p.split(path.sep).join('/');
const inside = (root, p) => { const r = path.relative(root, p); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r) ? `${toPosix(r)}/` : null; };

// big or scratch output that should not be committed: the desktop zips (GitHub refuses a file over 100 MB), the releases' copies of them, and tmp/
function GITIGNORE_LINES(paths, projectRoot) {
  const dist = inside(projectRoot, paths.dist);
  const releases = inside(projectRoot, paths.releases);
  return [...(dist ? [`${dist}electron/`] : []), ...(releases ? [`${releases}**/electron/`] : []), 'tmp/'];
}

function planInit({ kit, command, projectRoot, paths, legacyFile = null, withScripts = false }) {
  if (!path.isAbsolute(projectRoot)) throw new TypeError('planInit: projectRoot must be absolute');
  const actions = [];
  const rel = (f) => toPosix(path.relative(projectRoot, f)) || '.';
  const act = (a) => actions.push({ ...a, rel: rel(a.file) });
  const exists = (f) => fs.existsSync(f);

  // 1. itch-io-kit.cfg: the kit's defaults, comment keys saying what to fill; skipped when it is there, or when the old build-config.json would collide with it
  const cfgFile = path.join(projectRoot, CFG_FILE);
  const keys = ['title', 'slug', 'version', 'shareUrl', 'copyright', 'contactEmail', 'privacyUrl', 'privacyUpdated'].filter((k) => Object.hasOwn(kit.schema.defaultsObject(), k));
  if (exists(cfgFile)) act({ kind: 'config', file: cfgFile, status: 'skip', note: 'already exists' });
  else if (legacyFile) act({ kind: 'config', file: cfgFile, status: 'skip', note: `${rel(legacyFile)} is the old settings file; creating ${CFG_FILE} next to it would make the build fail (both files). Move the settings by hand, then run init again` });
  else {
    const body = {
      _comment: `${CFG_FILE}: this project's settings. Anything not set here uses the kit's default (${command} config schema lists every key, ${command} config where <key> says which file a value came from). Fill in: ${keys.join(', ')}. A leading underscore key like this one is ignored.`,
      ...kit.schema.defaultsObject(),
      // a null title would reach the starter listing as the word "null": write a placeholder a human fills (the doctor warns while it is there)
      ...(kit.schema.defaultsObject().title == null ? { title: '<Product Name>' } : {}),
    };
    act({ kind: 'config', file: cfgFile, status: 'write', content: `${JSON.stringify(body, null, 2)}\n` });
  }

  // 2. the skeleton under paths.game
  const game = paths.game;
  const gameState = exists(game) ? fs.statSync(game) : null;
  if (gameState && !gameState.isDirectory()) throw new InitError(`${rel(game)} exists and is not a folder`);
  act({ kind: 'folder', file: game, status: gameState ? 'skip' : 'write', ...(gameState ? { note: 'already exists' } : {}) });
  const present = gameState ? fs.readdirSync(game) : [];
  const has = (names) => present.find((f) => names.includes(f.toLowerCase()));
  const roleNames = (role) => pickupFor(kit).find((r) => r.role === role).names;
  const starter = (name, text, kind, roleKey) => {
    const hit = has(roleKey ? roleNames(roleKey) : [name.toLowerCase()]);
    if (hit) act({ kind, file: path.join(game, hit), status: 'skip', note: 'already exists' });
    else act({ kind, file: path.join(game, name), status: 'write', content: text });
  };
  starter('README.md', SDK_STARTERS.romNote(kit.romExtensions.join(' or ')), 'note', null);
  starter('about.md', kit.init?.about ?? SDK_STARTERS.about, 'about', 'about');
  starter('privacy-policy.txt', kit.init?.privacy ?? SDK_STARTERS.privacy, 'privacy', 'privacy');

  // the itch page text: the template, filled from what the defaults know (the same fill `itch listing --init` does)
  const listingHit = has(roleNames('itchListing'));
  if (listingHit) act({ kind: 'listing', file: path.join(game, listingHit), status: 'skip', note: 'already exists' });
  else {
    const config = deepMerge(sdkDefaults(), kit.schema.defaultsObject());
    // a null value would print as the word "null"; the listing shows the placeholder a human fills instead
    for (const [k, ph] of [['title', '<Product Name>'], ['slug', '<slug>'], ['version', '<version>']]) if (config[k] == null) config[k] = ph;
    act({ kind: 'listing', file: path.join(game, 'itch-listing.md'), status: 'write', content: fillTemplate(fs.readFileSync(ITCH_LISTING_TEMPLATE, 'utf8'), config, kit) });
  }

  // the placeholder icon: the kit's, else the SDK's cartridge
  const iconHit = has(roleNames('icon'));
  if (iconHit) act({ kind: 'icon', file: path.join(game, iconHit), status: 'skip', note: 'already exists' });
  else {
    const src = kit.init?.icon ? path.resolve(kit.root, kit.init.icon) : FALLBACK_ICON;
    const ext = path.extname(src).toLowerCase() === '.png' ? 'png' : 'svg';
    act({ kind: 'icon', file: path.join(game, `icon.${ext}`), status: 'write', copyFrom: src });
  }

  // 3. .gitignore: append the lines that are not already there
  const giFile = path.join(projectRoot, '.gitignore');
  const want = GITIGNORE_LINES(paths, projectRoot);
  const haveLines = exists(giFile) ? new Set(fs.readFileSync(giFile, 'utf8').split(/\r?\n/).map((l) => l.trim())) : new Set();
  const missing = want.filter((l) => !haveLines.has(l));
  if (missing.length === 0) act({ kind: 'gitignore', file: giFile, status: 'skip', note: 'already has these lines' });
  else act({ kind: 'gitignore', file: giFile, status: exists(giFile) ? 'append' : 'write', lines: missing });

  // 4. the npm scripts, only when asked
  if (withScripts) {
    const pkgFile = path.join(projectRoot, 'package.json');
    const scripts = INIT_SCRIPTS(command);
    if (!exists(pkgFile)) act({ kind: 'scripts', file: pkgFile, status: 'write', scripts, created: true });
    else {
      const text = fs.readFileSync(pkgFile, 'utf8');
      let pkg;
      try { pkg = JSON.parse(text); } catch (err) { throw new InitError(`${rel(pkgFile)} is not valid JSON (${err.message}); init --with-scripts did not touch it`); }
      if (pkg === null || typeof pkg !== 'object' || Array.isArray(pkg)) throw new InitError(`${rel(pkgFile)} is not a JSON object; init --with-scripts did not touch it`);
      const have = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
      const add = Object.fromEntries(Object.entries(scripts).filter(([k]) => !Object.hasOwn(have, k)));
      const kept = Object.keys(scripts).filter((k) => Object.hasOwn(have, k));
      if (Object.keys(add).length === 0) act({ kind: 'scripts', file: pkgFile, status: 'skip', note: 'every script is already there' });
      else act({ kind: 'scripts', file: pkgFile, status: 'append', scripts: add, kept, text, pkg });
    }
  }

  return { actions, romPresent: hasRom(game, kit), gameDir: game };
}

function applyInit(plan) {
  for (const a of plan.actions) {
    if (a.status === 'skip') continue;
    if (a.kind === 'folder') { fs.mkdirSync(a.file, { recursive: true }); continue; }
    fs.mkdirSync(path.dirname(a.file), { recursive: true });
    if (a.kind === 'gitignore') {
      if (a.status === 'write') fs.writeFileSync(a.file, `# itch-io-kit: big desktop zips and build scratch\n${a.lines.join('\n')}\n`, { flag: 'wx' });
      else {
        const text = fs.readFileSync(a.file, 'utf8');
        fs.appendFileSync(a.file, `${text === '' || text.endsWith('\n') ? '' : '\n'}\n# itch-io-kit: big desktop zips and build scratch\n${a.lines.join('\n')}\n`);
      }
    } else if (a.kind === 'scripts') {
      if (a.status === 'write') fs.writeFileSync(a.file, `${JSON.stringify({ name: path.basename(path.dirname(a.file)).toLowerCase().replace(/[^a-z0-9-_.]+/g, '-') || 'my-game', version: '0.0.0', private: true, scripts: a.scripts }, null, 2)}\n`, { flag: 'wx' });
      else {
        const indent = a.text.match(/^[{\[]\s*\n([ \t]+)\S/)?.[1] ?? 2;
        const next = { ...a.pkg, scripts: { ...(a.pkg.scripts ?? {}), ...a.scripts } };
        fs.writeFileSync(a.file, `${JSON.stringify(next, null, indent)}\n`);
      }
    } else if (a.copyFrom) fs.copyFileSync(a.copyFrom, a.file, fs.constants.COPYFILE_EXCL);
    else fs.writeFileSync(a.file, a.content, { flag: 'wx' });
  }
  return plan;
}
