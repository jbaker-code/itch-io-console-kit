/**
 * rom-source.mjs — M12: let a project compile its ROM and keep it outside the game folder.
 *
 * isRomPath(rom) → true when `rom` holds a '/' or '\' or a '..' (an out-of-folder path), false for a bare file name or null
 * resolveRomSource({ config, paths, projectRoot, rom }) → { rom, copied, source, dest }
 *   config.rom a bare name or null: nothing happens, { rom: config.rom, copied: false }. A path (relative to projectRoot, or absolute):
 *   the file is copied into paths.game under its own base name and `rom` is that bare name, which is all the rest of the pipeline sees.
 *   A missing source or a folder throws RomSourceError naming it. A different file already at the destination moves aside (move-aside.mjs,
 *   never deleted); an identical one is left alone (copied: false). The ROM's extension is the kit's to check, not checked here.
 * romFileName(rom) → the bare name the pipeline uses for a `rom` value (its base name)
 * runRomBuild({ command, cwd, spawn }) → { ran, status }   runs config.romBuild through spawn(command, cwd) → { status } (a shell command line); null or empty runs nothing
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { moveAside } from './move-aside.mjs';

export { isRomPath, romFileName, resolveRomSource, runRomBuild, RomSourceError };

class RomSourceError extends Error {}

const isRomPath = (rom) => typeof rom === 'string' && (/[\\/]/.test(rom) || rom.split(/[\\/]/).includes('..') || rom === '..');
const romFileName = (rom) => (typeof rom === 'string' ? rom.split(/[\\/]/).pop() : rom);
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

function resolveRomSource({ config, paths, projectRoot, rom = config?.rom ?? null }) {
  if (!isRomPath(rom)) return { rom, copied: false, source: null, dest: null };
  const source = path.resolve(projectRoot, rom);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) throw new RomSourceError(`rom "${rom}" is not a file (looked for ${source})`);
  const name = romFileName(rom);
  const dest = path.join(paths.game, name);
  fs.mkdirSync(paths.game, { recursive: true });
  if (fs.existsSync(dest)) {
    if (sha(dest) === sha(source)) return { rom: name, copied: false, source, dest };
    moveAside(dest, 'rom-source', { root: projectRoot });
  }
  fs.copyFileSync(source, dest);
  return { rom: name, copied: true, source, dest };
}

function runRomBuild({ command, cwd, spawn }) {
  if (typeof command !== 'string' || command.trim() === '') return { ran: false, status: 0 };
  return { ran: true, status: spawn(command, cwd).status };
}
