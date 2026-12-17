#!/usr/bin/env node
/**
 * itch-router.mjs — the `itch` suite router for the CLI dispatcher: the itch.io kit.
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after
 *   the suite name. A verb is one entry in VERBS: { summary, usage, run(args) → exit code or a promise of one }.
 *   The work lives in src/build/ (itch-zip, itch-images, itch-listing, itch-verify); this file parses options,
 *   prints, and moves older outputs aside. A bare `<command> itch` prints the help.
 *
 * USAGE
 *   <command> itch zip [--game <dir>] [--out <dir>] [--single <file>]
 *                               # <out>/<slug>-html5.zip (out defaults to dist/itch-io): index.html (the single file,
 *                               #   dist/single-file/<slug>.html unless --single names another, which must be fresh),
 *                               #   README.txt, the licence files (in licenses/) and the game's pass-through files, flat apart from licenses/; refuses
 *                               #   what breaks itch's limits; an older, different zip moves to tmp/safe-to-delete/itch-io/
 *   <command> itch images [--game <dir>] [--out <dir>] [--single <file>]
 *                               # cover, three screenshots, social image, favicon, rendered from the single file
 *                               #   through the test hooks into a scratch folder under os.tmpdir()/<project folder>/; <out> is touched only
 *                               #   when every page rendered clean, exit 1 (nothing replaced) if any page logged an error
 *   <command> itch listing [--game <dir>] [--out <dir>]
 *                               # write the game's itch-listing.md to <out>/itch-page.md (the kit's AI paragraph added in
 *                               #   front of the game's); exit 1 if the game has no itch-listing.md or an image it names is missing
 *   <command> itch listing --init [--game <dir>]
 *                               # write src/itch/listing.template.md into the game folder as itch-listing.md, filled from the
 *                               #   game's config; refuses to overwrite
 *   <command> itch verify [--game <dir>] [--out <dir>] [--zip <file>] [--only 1,2,3,4,5]
 *                               # convention I8's five checks against the zip (default <out>/<slug>-html5.zip)
 *   <command> itch --help
 *
 * EXIT CODES
 *   0 ok or help; 1 a refusal, a failed build or a failed check; 2 unknown verb or bad usage.
 */

import fs from 'node:fs';
import path from 'node:path';
import { resolveGameFolder, listGameFolder } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { namesFor, iconNames } from '../../build/names.mjs';
import { scratchDir } from '../../build/scratch-root.mjs';
import { importFromKit } from '../../kit/kit-require.mjs';
import { routerKit } from '../lib/router-kit.mjs';
import { planItchZip, writeItchZip, ItchZipError } from '../../build/itch-zip.mjs';
import os from 'node:os';
import { moveAside as moveAsideTo } from '../../build/move-aside.mjs';
import { renderImages } from '../../build/itch-images.mjs';
import { namedImages, checkImages, initListing, renderPage, ListingError } from '../../build/itch-listing.mjs';
import { findPlaceholders } from '../../build/doctor.mjs';
import { LISTING_FILE } from '../../build/shell-texts.mjs';

const SUITE = "itch";
const DEFAULT_VERB = null;
const { kit, command, root: KIT_ROOT, projectRoot: PROJECT_ROOT, spawnCli, paths: PATHS } = await routerKit();
const { loadConfig } = configFor(kit);
const { outputNames } = namesFor(kit);
const OPTS = ['game', 'out', 'zip', 'only'];
const FLAGS = ['init'];   // options that take no value

function parseOpts(args, allowed) {
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    const m = args[i].match(/^--([\w-]+)(?:=(.*))?$/);
    if (!m || !allowed.includes(m[1])) return { error: `unknown option ${args[i]}` };
    if (FLAGS.includes(m[1])) { opts[m[1]] = true; continue; }
    const v = m[2] ?? args[++i];
    if (v === undefined || v === '') return { error: `--${m[1]} needs a value` };
    opts[m[1]] = v;
  }
  return { opts };
}

const inProject = (p) => { const r = path.relative(PROJECT_ROOT, p); return !r.startsWith('..') && !path.isAbsolute(r); };
const shown = (p) => (inProject(p) ? path.relative(PROJECT_ROOT, p) : p);

// an older output moves aside through the one shared mover (never deleted): tmp/safe-to-delete/itch-io/ or beside it
const moveAside = (file) => moveAsideTo(file, 'itch-io', { root: PROJECT_ROOT });

// writes bytes to file; identical content is left alone, a different older file moves aside first
function writeOutput(file, bytes) {
  const buf = Buffer.from(bytes);
  if (fs.existsSync(file)) {
    if (fs.readFileSync(file).equals(buf)) return { unchanged: true, aside: null };
    const aside = moveAside(file);
    fs.writeFileSync(file, buf);
    return { unchanged: false, aside };
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return { unchanged: false, aside: null };
}

// the game folder, its config and the output folder every verb needs
function setup(verb, args, allowed) {
  const { opts, error } = parseOpts(args, allowed);
  if (error) { process.stderr.write(`${command} ${SUITE} ${verb}: ${error}\nusage:\n${VERBS[verb].usage}\n`); return { code: 2 }; }
  try {
    const { dir } = resolveGameFolder({ cwd: process.cwd(), game: opts.game ?? null, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS });
    const listing = listGameFolder(dir, { kit });
    const { config, harnessVersion } = loadConfig(dir, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
    const outDir = opts.out ? path.resolve(process.cwd(), opts.out) : path.resolve(PROJECT_ROOT, path.dirname(outputNames(config, { projectRoot: PROJECT_ROOT }).itchZip));
    return { opts, dir, listing, config, harnessVersion, outDir };
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} ${verb}: ${err.message}\n`);
    return { code: 1 };
  }
}

function itchZip(args) {
  const s = setup('zip', args, ['game', 'out', 'single']);
  if (s.code) return s.code;
  try {
    const singleFile = s.opts.single ? path.resolve(process.cwd(), s.opts.single) : undefined;
    const plan = planItchZip({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: s.dir, kit, listing: s.listing, config: s.config, singleFile });
    const r = writeItchZip({ root: PROJECT_ROOT, plan, outDir: s.outDir, moveAside });
    process.stdout.write(`${r.unchanged ? 'unchanged' : 'zip ->'} ${shown(r.zipFile)} ${r.bytes} bytes (${r.names.length} files, system zip -X -D)\n`);
    for (const n of r.names) process.stdout.write(`  ${n}\n`);
    if (r.aside) process.stdout.write(`the previous zip moved to ${shown(r.aside)}\n`);
    return 0;
  } catch (err) {
    if (!(err instanceof ItchZipError)) throw err;
    process.stderr.write(`${command} ${SUITE} zip: ${err.message}\n`);
    return 1;
  }
}

async function itchImages(args) {
  const s = setup('images', args, ['game', 'out', 'single']);
  if (s.code) return s.code;
  let chromium;
  try {
    ({ chromium } = await importFromKit(kit, '@playwright/test', { projectRoot: PROJECT_ROOT }));
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} images: needs the @playwright/test dev dependency (npm install): ${err.message}\n`);
    return 1;
  }
  const names = outputNames(s.config, { projectRoot: PROJECT_ROOT });
  let faviconFile = path.resolve(PROJECT_ROOT, iconNames(s.config, { projectRoot: PROJECT_ROOT }).favicon.file);
  const singleFile = s.opts.single ? path.resolve(process.cwd(), s.opts.single) : path.resolve(PROJECT_ROOT, names.singleFile);
  const scratch = fs.mkdtempSync(path.join(scratchDir(PROJECT_ROOT, 'itch-images'), 'run-'));
  try {
    if (!fs.existsSync(faviconFile) && s.opts.out) {
      // --out keeps every write out of dist/: the favicon is drawn into the scratch folder, `build icon` (which
      // would rewrite the shared dist/electron/build/icon.png for this game) is not run
      process.stdout.write(`${shown(faviconFile)} is missing: drawing the favicon into a scratch folder, dist/ is not touched (--out)\n`);
      const { planIcons, renderAll } = await import('../../build/icon.mjs');
      const plan = planIcons({ root: KIT_ROOT, gameDir: s.dir, kit, listing: s.listing, config: s.config });
      const drawn = await renderAll({ plan: { ...plan, outputs: plan.outputs.filter((o) => o.key === 'favicon') }, chromium });
      faviconFile = path.join(scratch, 'favicon-source.png');
      fs.writeFileSync(faviconFile, drawn[0].bytes);
    } else if (!fs.existsSync(faviconFile)) {
      process.stdout.write(`${shown(faviconFile)} is missing: running ${command} build icon first\n`);
      const r = spawnCli(['build', 'icon', '--game', s.dir], { stdio: 'inherit' });
      if (r.status !== 0) return 1;
    }
    const { images, problems } = await renderImages({ root: KIT_ROOT, config: s.config, kit, chromium, singleFile, faviconFile });
    // every image is rendered into the scratch folder first; <out> is only touched when every page was clean
    for (const img of images) fs.writeFileSync(path.join(scratch, img.name), img.bytes);
    if (problems.length) {
      process.stderr.write(`${command} ${SUITE} images: a page logged ${problems.length} problem(s), so nothing in ${shown(s.outDir)} was replaced:\n  ${problems.join('\n  ')}\n`);
      return 1;
    }
    for (const img of images) {
      const r = writeOutput(path.join(s.outDir, img.name), fs.readFileSync(path.join(scratch, img.name)));
      process.stdout.write(`${r.unchanged ? 'unchanged' : 'wrote'} ${shown(path.join(s.outDir, img.name))} (${img.bytes.length} bytes)${r.aside ? `, the previous one moved to ${shown(r.aside)}` : ''}\n`);
    }
    return 0;
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} images: ${err.message}\n`);
    return 1;
  } finally {
    if (fs.realpathSync(scratch).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(scratch, { recursive: true, force: true });   // our own mkdtemp folder
  }
}

function itchListing(args) {
  const s = setup('listing', args, ['game', 'out', 'init']);
  if (s.code) return s.code;
  if (s.opts.init) {
    try {
      const { file } = initListing({ root: PROJECT_ROOT, gameDir: s.dir, config: s.config, kit });
      process.stdout.write(`wrote ${shown(file)}: fill in every <placeholder> left in it (${command} doctor lists them)\n`);
      return 0;
    } catch (err) {
      if (!(err instanceof ListingError)) throw err;
      process.stderr.write(`${command} ${SUITE} listing: ${err.message}\n`);
      return 1;
    }
  }
  if (!s.listing.itchListing) {
    process.stderr.write(`${command} ${SUITE} listing: ${shown(s.dir)} has no ${LISTING_FILE}; ${command} itch listing --init${s.opts.game ? ` --game ${s.opts.game}` : ''} writes a first draft\n`);
    return 1;
  }
  const source = fs.readFileSync(path.join(s.dir, s.listing.itchListing), 'utf8');
  const text = renderPage(source, kit);
  const out = path.join(s.outDir, 'itch-page.md');
  const r = writeOutput(out, text);
  process.stdout.write(`${r.unchanged ? 'unchanged' : 'wrote'} ${shown(out)}${r.aside ? `, the previous one moved to ${shown(r.aside)}` : ''}\n`);
  const left = findPlaceholders(source);
  if (left.length) process.stderr.write(`warning: ${LISTING_FILE} still has ${left.length} placeholder(s), the first at line ${left[0].line}: ${left[0].text}\n`);
  const bad = checkImages({ names: namedImages(text), dir: s.outDir }).filter((c) => !c.ok);
  for (const b of bad) process.stderr.write(`  ${b.name}: ${b.message}\n`);
  if (bad.length) { process.stderr.write(`${command} ${SUITE} listing: ${bad.length} image(s) the listing names are missing or the wrong size (run ${command} itch images)\n`); return 1; }
  return 0;
}

async function itchVerify(args) {
  const s = setup('verify', args, OPTS);
  if (s.code) return s.code;
  const { runVerify, formatVerify } = await import('../../build/itch-verify.mjs');
  let only = null;
  if (s.opts.only) {
    only = s.opts.only.split(',').map(Number);
    if (only.some((n) => !Number.isInteger(n) || n < 1 || n > 5)) { process.stderr.write(`${command} ${SUITE} verify: --only takes numbers 1 to 5\n`); return 2; }
  }
  const zip = s.opts.zip ? path.resolve(process.cwd(), s.opts.zip) : path.join(s.outDir, path.basename(outputNames(s.config).itchZip));
  const { chromium } = await importFromKit(kit, '@playwright/test', { projectRoot: PROJECT_ROOT });
  const results = await runVerify({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: s.dir, kit, listing: s.listing, config: s.config, zip, imagesDir: s.outDir, only, chromium });
  process.stdout.write(formatVerify(results));
  return results.every((r) => r.ok) ? 0 : 1;
}

const ZIP_USAGE = `  ${command} itch zip [--game <dir>] [--out <dir>] [--single <file>]   # <out>/<slug>-html5.zip, flat, with notices; out defaults to dist/itch-io`;
const IMAGES_USAGE = `  ${command} itch images [--game <dir>] [--out <dir>] [--single <file>]   # cover.png, screenshot-1..3, promo-social-1200x630.png, favicon-512.png`;
const LISTING_USAGE = `  ${command} itch listing [--game <dir>] [--out <dir>]   # <out>/itch-page.md from the game's itch-listing.md\n  ${command} itch listing --init [--game <dir>]   # write a filled-in first itch-listing.md into the game folder (never overwrites)`;
const VERIFY_USAGE = `  ${command} itch verify [--game <dir>] [--out <dir>] [--zip <file>] [--only 1,2,3,4,5]   # the five I8 checks on the zip`;

const VERBS = {
  "zip"          : { summary: "the HTML5 zip, flat, with notices", usage: ZIP_USAGE, run: itchZip },
  "images"       : { summary: "cover, screenshots, social card, favicon", usage: IMAGES_USAGE, run: itchImages },
  "listing"      : { summary: "write dist/itch-io/itch-page.md from the game's itch-listing.md (--init: a first draft)", usage: LISTING_USAGE, run: itchListing },
  "verify"       : { summary: "run the itch checks against the zip", usage: VERIFY_USAGE, run: itchVerify },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — the itch.io kit

Usage:
  ${command} ${SUITE} <verb> [args…]

Verbs:
${lines.join('\n')}${DEFAULT_VERB ? `\n\nWith no verb, runs '${DEFAULT_VERB}'.` : ''}`);
}

// `the CLI <suite> <verb> --help`: that verb's usage, exit 0.
function verbHelp(verb) {
  const v = VERBS[verb];
  console.log(`${command} ${SUITE} ${verb} — ${v.summary}${v.usage ? `\n\nUsage:\n${v.usage}` : ''}`);
  return 0;
}

function main(argv) {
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
  return VERBS[verb].run(rest);
}

// a verb may be async (images and verify drive a browser); the code is set once it settles
Promise.resolve(main(process.argv)).then((code) => { process.exitCode = code; }, (err) => { process.stderr.write(`${command} ${SUITE}: ${err.stack ?? err}\n`); process.exitCode = 1; });
