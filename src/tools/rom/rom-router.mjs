#!/usr/bin/env node
/**
 * rom-router.mjs — the `rom` suite router for the CLI dispatcher: ROM tools.
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after
 *   the suite name. A verb is one entry in VERBS: { summary, run(args) → exit code }. To build a verb,
 *   replace its `stub(...)` with a function that calls a library module under src/build/ and returns
 *   an exit code. Nothing else changes.
 *   A bare `<command> rom` prints the help.
 *
 * USAGE
 *   <command> rom info [<file>] [--game <dir>] [--json]
 *                              # read the ROM header (the kit's rom module says how it is shown).
 *                              #   No file: the ROM of the game folder the build would use (--game, else
 *                              #   paths.game, itch-io-kit/game/ by default; never example/), honouring the config's `rom`.
 *   <command> rom check [<file>] [--game <dir>] [--frames N] [--presses "start@180,start@76,a@76,a@136"]
 *                      [--hold N] [--out <dir>]
 *                              # boot the ROM headless in the kit's adapter (no window, no audio out),
 *                              #   print the mapper verdict, apply the presses to player 1, and write
 *                              #   frame-NNNN.png (NNNN = frames since power-on, zero-padded to 4) at each
 *                              #   press and at the end. <button>@<frames>: frames count from the previous
 *                              #   press; each press is held --hold frames (default 4). --frames defaults to
 *                              #   the last press + 120. Without --presses the schedule is verify.romCheck.presses
 *                              #   (itch-io-kit.cfg; for --game <dir> also that folder's legacy build-config.json), else the
 *                              #   kit's, else start then the pad's first action button (derived from the adapter).
 *                              #   Output: --out, else <tmpdir>/<project folder>/rom-check/<rom slug>/. PNGs from an
 *                              #   earlier run there move beside themselves as <file>.previous-<time>.
 *                              #   Warns when every captured frame is one colour.
 *   <command> rom --help
 *
 * EXIT CODES
 *   0 ok or help; 1 not a valid ROM file, no ROM, unreadable file, unsupported cart variant, emulator threw;
 *   2 unknown verb or bad usage.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveGameFolder, listGameFolder, GameFolderError } from '../../build/game-folder.mjs';
import { slugify, ConfigError } from '../../build/config.mjs';
import { moveAside as moveAsideTo, stampNow } from '../../build/move-aside.mjs';
import { encodePng } from '../../build/png.mjs';
import { scratchDir } from '../../build/scratch-root.mjs';
import { defaultPresses, DEFAULT_HOLD, RomCheckError, parsePresses, defaultFrames, runRomCheck } from '../../build/rom-check.mjs';
import { routerKit, layeredConfig } from '../lib/router-kit.mjs';

const SUITE = "rom";
const { kit, command, root: KIT_ROOT, projectRoot: PROJECT_ROOT, paths: PATHS, resolved } = await routerKit();
const { readHeader, formatSize, RomError } = kit.rom;
const DEFAULT_VERB = null;
const ROM_EXT = new RegExp(`(${kit.romExtensions.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`, 'i');
const LEGACY_CONFIG = 'build-config.json';

function info(args) {
  let game = null;
  let json = false;
  const files = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--json') json = true;
    else if (a === '--game') game = args[++i];
    else if (a.startsWith('--game=')) game = a.slice(7);
    else if (a.startsWith('-')) { process.stderr.write(`${command} ${SUITE} info: unknown option ${a}\n`); return 2; }
    else files.push(a);
  }
  if (files.length > 1 || (game === undefined)) { process.stderr.write(`${command} ${SUITE} info: usage: info [<file>] [--game <dir>] [--json]\n`); return 2; }
  try {
    let file = files[0];
    if (!file) {
      const { dir } = resolveGameFolder({ cwd: process.cwd(), root: KIT_ROOT, projectRoot: PROJECT_ROOT, game, kit, paths: PATHS });
      try {
        file = path.join(dir, listGameFolder(dir, { kit }).rom);
      } catch (err) {
        // the ROM may be fine while another file in the folder is not: rom info only needs the ROM
        if (!(err instanceof GameFolderError) || !err.listing?.rom) throw err;
        file = path.join(dir, err.listing.rom);
      }
    }
    const h = readHeader(fs.readFileSync(file));
    const shown = path.relative(process.cwd(), file) || file;
    if (json) {
      console.log(JSON.stringify({ file: shown, ...h }, null, 2));
      return 0;
    }
    // a kit may supply rom.infoRows(header) → [[label, value], …] for the details of its own header; the generic rows are
    // the file, the header in one line, the variant (the kit's word for it) and the size
    const rows = [
      ['file', shown],
      ...(typeof kit.rom.infoRows === 'function' ? kit.rom.infoRows(h) : [
        ['header', kit.rom.describeHeader(h)],
        [kit.rom.variantWord, `${kit.rom.variantOf(h)} (${kit.rom.variantName(kit.rom.variantOf(h))})`],
      ]),
      ['size', `${h.fileSize} bytes${h.fileSize === h.expectedSize ? ', matches the header' : `, header says ${h.expectedSize}`}`],
    ];
    for (const [k, v] of rows) console.log(`${k.padEnd(10)}${v}`);
    for (const w of h.warnings) console.log(`warning   ${w}`);
    return 0;
  } catch (err) {
    if (err instanceof RomError || err instanceof GameFolderError || err.code === 'ENOENT' || err.code === 'EISDIR') {
      process.stderr.write(`${command} ${SUITE} info: ${err.message}\n`);
      return 1;
    }
    throw err;
  }
}

// The ROM file named on the command line, or the one in the game folder the build would use.
function pickRom(file, game) {
  if (file) return path.resolve(file);
  const { dir } = resolveGameFolder({ cwd: process.cwd(), root: KIT_ROOT, projectRoot: PROJECT_ROOT, game, kit, paths: PATHS });
  try {
    return path.join(dir, listGameFolder(dir, { kit }).rom);
  } catch (err) {
    if (!(err instanceof GameFolderError) || !err.listing?.rom) throw err;
    return path.join(dir, err.listing.rom);
  }
}

function emulatorLabel() {
  if (!kit.emulator.versionFile) return kit.emulator.name;
  try { return `${kit.emulator.name} ${JSON.parse(fs.readFileSync(path.join(KIT_ROOT, kit.emulator.versionFile), 'utf8')).version}`; } catch { return `${kit.emulator.name} (unknown version)`; }
}

// Moves earlier frame-*.png out of `out` (never deletes them) through the shared mover: into
// tmp/safe-to-delete/rom-check/<slug>-<time>/ when `out` is inside the project (an --out there), else beside each file as <file>.previous-<time>.
function moveAsideOld(out, slug) {
  if (!fs.existsSync(out)) return null;
  const old = fs.readdirSync(out).filter((f) => /^frame-\d+\.png$/.test(f));
  if (old.length === 0) return null;
  const stamp = stampNow();
  let aside = null;
  for (const f of old) aside = path.dirname(moveAsideTo(path.join(out, f), `rom-check/${slug}-${stamp}`, { root: PROJECT_ROOT, stamp }));
  return aside;
}

// The press schedule the project asks for: verify.romCheck.presses from the layered config (itch-io-kit.cfg, or the env var
// ITCH_IO_KIT_VERIFY_ROM_CHECK_PRESSES), read through the --game folder's own legacy build-config.json when that flag is given, else the kit's
// romCheck.presses, else null (the caller derives one from the adapter's buttons). Having that legacy file and an itch-io-kit.cfg is the
// same error every other verb gives.
function configuredPresses(game) {
  let raw = resolved.raw;
  if (game) {
    const dir = path.resolve(game);
    raw = layeredConfig({ kit, projectRoot: PROJECT_ROOT, legacyFiles: [path.join(dir, LEGACY_CONFIG), path.join(PROJECT_ROOT, LEGACY_CONFIG)] }).raw;
  }
  return raw.verify?.romCheck?.presses ?? kit.romCheck.presses ?? null;
}

async function check(args) {
  const usage = 'usage: check [<file>] [--game <dir>] [--frames N] [--presses "<button>@<frames>,…"] [--hold N] [--out <dir>]';
  const opts = { game: null, frames: null, presses: null, hold: String(DEFAULT_HOLD), out: null };
  const files = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const eq = a.indexOf('=');
    const name = a.startsWith('--') ? (eq > 0 ? a.slice(2, eq) : a.slice(2)) : null;
    if (name === null) { if (a.startsWith('-')) return usageError('check', `unknown option ${a}`, usage); files.push(a); continue; }
    if (!Object.hasOwn(opts, name)) return usageError('check', `unknown option ${a}`, usage);
    const value = eq > 0 ? a.slice(eq + 1) : args[++i];
    if (value === undefined) return usageError('check', `--${name} needs a value`, usage);
    opts[name] = value;
  }
  if (files.length > 1) return usageError('check', 'one ROM at most', usage);
  if (!/^\d+$/.test(opts.hold) || Number(opts.hold) < 1) return usageError('check', `--hold must be a whole number of frames, at least 1, got "${opts.hold}"`, usage);
  if (opts.frames !== null && !/^\d+$/.test(opts.frames)) return usageError('check', `--frames must be a whole number, got "${opts.frames}"`, usage);
  const hold = Number(opts.hold);

  const adapter = await kit.createAdapter();
  let presses;
  try {
    const schedule = opts.presses ?? configuredPresses(opts.game) ?? defaultPresses({ buttons: adapter.constants.buttons, readmeOrder: kit.pad.readmeOrder });
    presses = parsePresses(schedule, { buttons: adapter.constants.buttons, hold });
  } catch (err) {
    if (err instanceof ConfigError) { process.stderr.write(`${command} ${SUITE} check: ${err.message}\n`); return 1; }
    return usageError('check', err.message, usage);
  }
  const frames = opts.frames === null ? defaultFrames(presses) : Number(opts.frames);
  const last = presses.length ? presses[presses.length - 1].at + hold : 0;
  if (frames <= last) return usageError('check', `--frames ${frames} ends before the last press is released (frame ${last})`, usage);

  let file;
  let bytes;
  let header;
  try {
    file = pickRom(files[0], opts.game);
    bytes = new Uint8Array(fs.readFileSync(file));
    header = readHeader(bytes);
  } catch (err) {
    if (err instanceof RomError || err instanceof GameFolderError || err.code === 'ENOENT' || err.code === 'EISDIR') {
      process.stderr.write(`${command} ${SUITE} check: ${err.message}\n`);
      return 1;
    }
    throw err;
  }
  const shown = path.relative(process.cwd(), file) || file;
  const slug = slugify(path.basename(file).replace(ROM_EXT, ''));
  const out = opts.out ? path.resolve(opts.out) : scratchDir(PROJECT_ROOT, 'rom-check', slug);

  console.log(`rom       ${shown}`);
  const emulator = emulatorLabel();
  const word = kit.rom.variantWord;
  const variant = kit.rom.variantOf(header);
  const vname = kit.rom.variantName(variant);
  if (!kit.rom.supportedVariants().includes(variant)) {
    console.log(`${word.padEnd(10)}${variant} (${vname}): NOT supported by ${emulator}`);
    console.log(`${' '.repeat(10)}${emulator} runs ${word}s ${kit.rom.supportedVariants().join(', ')}`);
    process.stderr.write(`${command} ${SUITE} check: ${word} ${variant} is not one the emulator implements, the game cannot run\n`);
    return 1;
  }
  console.log(`${word.padEnd(10)}${variant} (${vname}): supported by ${emulator}`);
  for (const w of header.warnings) console.log(`warning   ${w}`);
  console.log(`presses   ${presses.length ? presses.map((p) => `${p.button}@${p.at}`).join(', ') : 'none'} (frame numbers from power-on, held ${hold} frames)`);
  console.log(`frames    ${frames}`);

  let shots;
  try {
    ({ shots } = await runRomCheck({ adapter, bytes, presses, frames, hold, skipColumns: kit.romCheck.skipColumns }));
  } catch (err) {
    if (err instanceof RomCheckError) { process.stderr.write(`${command} ${SUITE} check: ${err.message}\n`); return 1; }
    process.stderr.write(`${command} ${SUITE} check: the emulator refused the ROM: ${err.message}\n`);
    return 1;
  }

  // PNGs into scratch under os.tmpdir()/<project folder>/rom-check/ first, then copied into the output folder
  const scratch = fs.mkdtempSync(path.join(scratchDir(PROJECT_ROOT, 'rom-check'), 'run-'));
  try {
    const names = [];
    for (const s of shots) {
      const name = `frame-${String(s.frame).padStart(4, '0')}.png`;
      fs.writeFileSync(path.join(scratch, name), encodePng({ width: adapter.constants.width, height: adapter.constants.height, data: s.rgba }));
      names.push(name);
    }
    const aside = moveAsideOld(out, slug);
    if (aside) {
      const r = path.relative(process.cwd(), aside);
      console.log(`moved     the previous run's PNGs to ${r.startsWith('..') ? aside : r}`);
    }
    fs.mkdirSync(out, { recursive: true });
    for (const name of names) fs.copyFileSync(path.join(scratch, name), path.join(out, name));
    const rel = path.relative(process.cwd(), out);
    const outShown = rel === '' ? '.' : rel.startsWith('..') ? out : rel;
    shots.forEach((s, i) => console.log(`wrote     ${path.join(outShown, names[i])}  ${s.label}, ${s.blank ? 'one flat colour' : `${s.colours} colours`}`));
  } finally {
    if (fs.realpathSync(scratch).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(scratch, { recursive: true, force: true });   // our own mkdtemp folder
  }
  if (shots.every((s) => s.blank)) {
    console.log(`warning   every captured frame is one colour${kit.romCheck.skipColumns ? ` (the left ${kit.romCheck.skipColumns} columns aside)` : ''}: the ROM ran without throwing but drew nothing visible`);
  }
  console.log(`ok        ran ${frames} frames with no emulator error`);
  return 0;
}

function usageError(verb, msg, usage) {
  process.stderr.write(`${command} ${SUITE} ${verb}: ${msg}\n  ${usage}\n`);
  return 2;
}

const VERBS = {
  "info"         : { summary: "read the ROM header", usage: `  ${command} rom info [<file>] [--game <dir>] [--json]\n  No file: the ROM of the game folder the build would use.`, run: info },
  "check"        : { summary: "boot headless, apply scripted presses, write PNG screenshots", usage: `  ${command} rom check [<file>] [--game <dir>] [--frames N] [--presses "<button>@<frames>,…"] [--hold N] [--out <dir>]\n  Boots the ROM headless, writes frame-NNNN.png at each press and at the end (default out: <tmpdir>/<project folder>/rom-check/<slug>/; the default presses come from the adapter's buttons).`, run: check },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — ROM tools

Usage:
  ${command} ${SUITE} <verb> [args…]
  ${command} ${SUITE} info [<file>] [--game <dir>] [--json]
  ${command} ${SUITE} check [<file>] [--game <dir>] [--frames N] [--presses "<button>@<frames>,…"] [--hold N] [--out <dir>]

Verbs:
${lines.join('\n')}${DEFAULT_VERB ? `\n\nWith no verb, runs '${DEFAULT_VERB}'.` : ''}`);
}

// `the CLI <suite> <verb> --help`: that verb's usage, exit 0.
function verbHelp(verb) {
  const v = VERBS[verb];
  console.log(`${command} ${SUITE} ${verb} — ${v.summary}${v.usage ? `\n\nUsage:\n${v.usage}` : ''}`);
  return 0;
}

async function main(argv) {
  let args = argv.slice(2);
  if (args[0] === '--help' || args[0] === '-h' || (args.length === 0 && !DEFAULT_VERB)) {
    help();
    return 0;
  }
  if (DEFAULT_VERB && (args.length === 0 || args[0].startsWith('-'))) args = [DEFAULT_VERB, ...args];
  const [verb, ...rest] = args;
  if (!Object.hasOwn(VERBS, verb)) {
    process.stderr.write(`${command} ${SUITE}: unknown verb '${verb}' (try ${command} ${SUITE} --help)\n`);
    return 2;
  }
  if (rest.includes('--help') || rest.includes('-h')) return verbHelp(verb);
  return await VERBS[verb].run(rest);
}

// exitCode, not exit(): stdout to a pipe is asynchronous on macOS and exit() can cut it short.
process.exitCode = await main(process.argv);
