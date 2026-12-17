/**
 * game-folder.mjs — find the game folder and sort its files by the contract in game/README.md.
 *
 * resolveGameFolder({ cwd, game, root, projectRoot, kit, paths }) → { dir, source, legacy? }
 *   `--game <dir>` wins (resolved against cwd, must be a folder; an empty value or a file is an error, never a silent fallback); else paths.game (the resolved
 *   config's game folder, default <projectRoot>/itch-io-kit/game/) if it holds a ROM (one of kit.romExtensions); else the old <projectRoot>/game/ if THAT holds a ROM, or exists while paths.game does not
 *   (the layout before paths.root; returns legacy: true so the doctor can say so); else { dir: paths.game, source: 'game' } even when it is empty or missing, so the build says
 *   "no ROM" about the folder the developer meant. It NEVER falls back to the kit's example/ (M8): the `sample` verb builds example/ explicitly with --game.
 *   `root` defaults to cwd and `projectRoot` defaults to `root`; `paths` (kit-config.mjs resolvePaths) defaults to the SDK's defaults.
 *   source: 'flag' | 'game'.
 *
 * listGameFolder(dir, { rom, kit }) → { dir, rom, config, privacy, about, icon, itchListing, passThrough[], ignored[] }
 *   File names (relative to dir, '/'-separated) by role. ignored[] is [{ file, reason }]. `rom` is the
 *   config's `rom` key; when not passed, it is read from <dir>/build-config.json if that parses.
 *   Throws GameFolderError (.problems = [{ code, file?, message }], every problem found, not just the first)
 *   for: no ROM, several ROMs with no `rom`, a `rom` that isn't there, two privacy policies or two icons of the same kind (icon.png beside icon.svg is fine: the PNG is the icon, the SVG its source),
 *   and the reserved names README.txt and index.html. The error's .listing holds what could be sorted.
 *
 * itchListing is the game's own itch page text (itch-listing.md); it is read at build time and never shipped in a zip.
 *
 * pickupFor(kit) is the table as data (the ROM row names the kit's extensions); a kit's test can check it against game/README.md's table.
 * Every function takes the kit: the ROM extensions and the reserved licence file name are the kit's.
 * Reads the file system only when called; prints nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolvePaths } from './kit-config.mjs';

export { gameLabel, pickupFor, reservedFor, IGNORED_NAMES, GameFolderError, resolveGameFolder, listGameFolder, hasRom };

// role → the names game/README.md lists for it. Matching is case-insensitive.
const pickupFor = (kit) => Object.freeze([
  { role: 'rom', names: kit.romExtensions.map((e) => `*${e}`) },
  { role: 'config', names: ['build-config.json'] },
  { role: 'privacy', names: ['privacy-policy.txt', 'privacy-policy.md'] },
  { role: 'about', names: ['about.md'] },
  { role: 'icon', names: ['icon.png', 'icon.svg'] },
  { role: 'itchListing', names: ['itch-listing.md'] },
]);
// written by the build; a file of that name in the game folder is refused. notices.mjs holds the same list
// (buildNames(kit)) and a test keeps the two equal, except LICENSE.txt: a game's own licence of that name is not
// refused, it is renamed to LICENSE.game.txt on the way into a zip.
const reservedFor = (kit) => Object.freeze([
  'README.txt', 'index.html', 'NOTICE.txt', 'NOTICE.console-kit.txt', kit.emulator.licenceName, 'OFL.txt', 'LICENSE.electron.txt', 'LICENSES.chromium.html',
]);
// skipped quietly at the top of the folder (dot-files are skipped everywhere)
const IGNORED_NAMES = Object.freeze(['.gitkeep', 'README.md']);

class GameFolderError extends Error {
  constructor(dir, problems) {
    super(`${dir}: ${problems.map((p) => p.message).join('; ')}`);
    this.name = 'GameFolderError';
    this.dir = dir;
    this.problems = problems;
  }
}

const lc = (s) => s.toLowerCase();
const isRomFor = (kit) => (f) => kit.romExtensions.some((e) => lc(f).endsWith(e));

const isFolder = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };

function hasRom(dir, kit) {
  const isRomName = isRomFor(kit);
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).some((e) => e.isFile() && isRomName(e.name) && !e.name.startsWith('.'));
  } catch { return false; }
}

function resolveGameFolder({ cwd, game = null, root = cwd, projectRoot = root, kit, paths = null } = {}) {
  if (game !== null && game !== undefined) {
    if (typeof game !== 'string' || game.trim() === '') {
      throw new GameFolderError(cwd, [{ code: 'empty-game', message: '--game needs a folder, got an empty value' }]);
    }
    const dir = path.resolve(cwd, game);
    if (fs.existsSync(dir) && !fs.statSync(dir).isDirectory()) {
      throw new GameFolderError(dir, [{ code: 'not-a-folder', message: `--game ${game}: that is a file, not a folder` }]);
    }
    if (!fs.existsSync(dir)) {
      throw new GameFolderError(dir, [{ code: 'no-folder', message: `--game ${game}: no such folder` }]);
    }
    return { dir, source: 'flag' };
  }
  const ws = projectRoot ?? root;
  const gameDir = (paths ?? resolvePaths({ projectRoot: ws })).game;
  if (hasRom(gameDir, kit)) return { dir: gameDir, source: 'game' };
  const oldGameDir = path.join(ws, 'game');
  const external = path.resolve(ws) !== path.resolve(root);
  if (path.resolve(oldGameDir) !== path.resolve(gameDir) && (hasRom(oldGameDir, kit) || (external && isFolder(oldGameDir) && !isFolder(gameDir)))) return { dir: oldGameDir, source: 'game', legacy: true };
  return { dir: gameDir, source: 'game' };
}

function romFromConfig(dir) {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, 'build-config.json'), 'utf8'));
    return typeof raw?.rom === 'string' ? raw.rom.split(/[\\/]/).pop() : null;   // an out-of-folder path was copied into the game folder (rom-source.mjs): its base name
  } catch { return null; }
}

// Every visible file under dir, as '/'-separated relative paths; hidden files and folders skipped.
function walkFiles(dir, rel = '') {
  const out = { files: [], hidden: [] };
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.name.startsWith('.')) { out.hidden.push(p); continue; }
    if (e.isDirectory()) {
      const sub = walkFiles(dir, p);
      out.files.push(...sub.files);
      out.hidden.push(...sub.hidden);
    } else if (e.isFile()) out.files.push(p);
  }
  return out;
}

// The game folder as the developer should type it: relative to where they are when it sits under there, else the full path.
function gameLabel(dir) {
  const r = path.relative(process.cwd(), dir);
  return `${r && !r.startsWith('..') && !path.isAbsolute(r) ? r.split(path.sep).join('/') : dir}/`;
}

function listGameFolder(dir, { rom, kit } = {}) {
  const PICKUP = pickupFor(kit);
  const RESERVED = reservedFor(kit);
  const isRomName = isRomFor(kit);
  const exts = kit.romExtensions.join(' or ');
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    throw new GameFolderError(dir, [{ code: 'no-folder', message: `no such folder (put a ROM in ${gameLabel(dir)}, or pass --game <dir>)` }]);
  }
  const romKey = rom === undefined ? romFromConfig(dir) : rom;
  const { files, hidden } = walkFiles(dir);
  const result = { dir, rom: null, config: null, privacy: null, about: null, icon: null, itchListing: null, passThrough: [], ignored: [] };
  const problems = [];
  const top = files.filter((f) => !f.includes('/'));
  for (const f of hidden) result.ignored.push({ file: f, reason: 'hidden (dot-file)' });

  // the ROM
  const roms = top.filter(isRomName);
  if (romKey) {
    const hit = roms.find((f) => f.toLowerCase() === romKey.toLowerCase());
    if (!hit) problems.push({ code: 'rom-missing', file: romKey, message: `the config names rom "${romKey}" but there is no such ${exts} file here` });
    else result.rom = hit;
  } else if (roms.length === 1) result.rom = roms[0];
  else if (roms.length === 0) problems.push({ code: 'no-rom', message: `no ${exts} file (the game folder needs exactly one ROM; put one in ${gameLabel(dir)} or pass --game <dir>)` });
  else problems.push({ code: 'two-roms', message: `${roms.length} ${exts} files (${roms.join(', ')}); set "rom" in itch-io-kit.cfg to pick one (build-config.json for a --game folder)` });
  for (const f of roms) if (f !== result.rom) result.ignored.push({ file: f, reason: 'another ROM, not the one picked' });

  for (const f of top) {
    if (isRomName(f)) continue;
    const name = lc(f);
    if (RESERVED.some((r) => lc(r) === name)) {
      problems.push({ code: 'reserved', file: f, message: `${f} is a reserved name (the build writes its own ${f}); rename or remove yours` });
      continue;
    }
    if (IGNORED_NAMES.some((n) => lc(n) === name)) {
      result.ignored.push({ file: f, reason: name === 'readme.md' ? "the folder's own notes, not shipped" : 'placeholder' });
      continue;
    }
    const rule = PICKUP.find((r) => r.role !== 'rom' && r.names.includes(name));
    if (!rule) { result.passThrough.push(f); continue; }
    if (rule.role === 'icon' && result.icon && lc(result.icon) !== name && [result.icon, f].some((x) => lc(x) === 'icon.png') && [result.icon, f].some((x) => lc(x) === 'icon.svg')) {
      // icon.png and icon.svg together: the PNG is the icon (what the build checks and ships), the SVG is the
      // source it was drawn from, kept beside it and not shipped
      const svg = lc(result.icon) === 'icon.svg' ? result.icon : f;
      const png = svg === f ? result.icon : f;
      result.icon = png;
      result.ignored.push({ file: svg, reason: `the source icon.png was rendered from, not shipped` });
      continue;
    }
    if (result[rule.role]) {
      problems.push({ code: `two-${rule.role}`, file: f, message: `both ${result[rule.role]} and ${f}; keep one` });
      continue;
    }
    result[rule.role] = f;
  }
  result.passThrough.push(...files.filter((f) => f.includes('/')));
  if (problems.length) {
    const err = new GameFolderError(dir, problems);
    err.listing = result; // what could be sorted, so the doctor can still show the folder
    throw err;
  }
  return result;
}
