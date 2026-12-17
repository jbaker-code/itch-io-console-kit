#!/usr/bin/env node
/**
 * build-router.mjs — the `build` suite router for the CLI dispatcher: build the artifacts.
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after
 *   the suite name. A verb is one entry in VERBS: { summary, usage, run(args) → exit code (or a promise of one) }.
 *   A bare `<command> build` prints the help.
 *
 * USAGE
 *   <command> build all [--game <dir>] [--os mac|win|all]
 *                                      # the doctor first (exit 1 on errors), then icon, single, itch zip, images and listing,
 *                                      #   the ROM zip, electron build (the host's OS; `all` adds the other, cross-built and not run), each
 *                                      #   through its own verb. One line per stage, then every output path and size.
 *                                      #   The output of each goes to <tmpdir>/<project folder>/builds/build-<time>/build.log and a JSON pointer
 *                                      #   (build.json) beside it. Stops at the first failure; under 3 GB free it builds nothing.
 *   <command> build single [--game <dir>] [--out <dir>]
 *                                      # the doctor first (exit 1 on errors), then dist/single-file/<slug>.html;
 *                                      #   an older, different file there moves to tmp/safe-to-delete/single-file/
 *   <command> build itch [--game <dir>]
 *                                      # itch zip, then images, then listing, in order, stopping at the first failure:
 *                                      #   dist/itch-io/<slug>-html5.zip, the images and itch-page.md (build the single file first)
 *   <command> build rom [--game <dir>]
 *                                      # the doctor first (exit 1 on errors), then dist/rom/<slug>-rom.zip: the raw ROM, HOW-TO-RUN.txt and
 *                                      #   licenses/ (the kit's, the SDK's and the emulator's licences, the game's own); an older, different zip
 *                                      #   moves to tmp/safe-to-delete/rom-zip/
 *   <command> build electron [--game <dir>] [--os mac|win] [--arch x64,arm64]
 *                                      # <command> electron build: the unsigned desktop apps, zipped into dist/electron/
 *   <command> build check [--dist <dir>]
 *                                      # rebuild every dist/single-file/*.html in memory from the game folder its
 *                                      #   banner names and byte-compare; exit 1 naming each stale file,
 *                                      #   and exit 1 when the folder is empty or missing
 *   <command> build icon [--game <dir>]
 *                                      # rasterise the game's icon (icon.svg, icon.png, else the kit's cartridge)
 *                                      #   into the 1024 master, the 512 favicon and the Electron build/icon.png,
 *                                      #   under dist/electron/build/; an older, different file moves aside
 *   <command> build --help
 *
 * EXIT CODES
 *   0 ok or help; 1 doctor errors, a failed build, or a stale file; 2 unknown verb or bad usage.
 */

import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { doctorReport } from '../../build/doctor.mjs';
import { resolveGameFolder } from '../../build/game-folder.mjs';
import { buildSingleFile } from '../../build/single-file.mjs';
import { checkSingleFiles } from '../../build/deterministic.mjs';
import { listGameFolder } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { planIcons, renderAll } from '../../build/icon.mjs';
import { runBuildAll, itchVerbs, hostOs } from '../../build/build-all.mjs';
import { planRomZip, writeRomZip, RomZipError } from '../../build/rom-zip.mjs';
import { namesFor } from '../../build/names.mjs';
import { ownOutputs } from '../../build/output-set.mjs';
import { resolveRomSource, runRomBuild, RomSourceError } from '../../build/rom-source.mjs';
import { moveAside as moveAsideTo } from '../../build/move-aside.mjs';
import { importFromKit } from '../../kit/kit-require.mjs';
import { routerKit } from '../lib/router-kit.mjs';

const SUITE = "build";
const DEFAULT_VERB = null;
const { kit, command, root: KIT_ROOT, projectRoot: PROJECT_ROOT, spawnCli, paths: PATHS, resolved } = await routerKit();
const { loadConfig } = configFor(kit);

// build all: the doctor first (its report is printed in full, errors stop here with exit 1), then every stage in
// order through its own verb (src/build/build-all.mjs), a log and a pointer under <tmpdir>/<project folder>/builds/.
async function buildAll(args) {
  const { opts, error } = parseOpts(args, ['game', 'os']);
  if (error) { process.stderr.write(`${command} ${SUITE} all: ${error}\nusage:\n${ALL_USAGE}\n`); return 2; }
  if (opts.os && !['mac', 'win', 'all'].includes(opts.os)) { process.stderr.write(`${command} ${SUITE} all: --os is mac, win or all, not ${opts.os}\n`); return 2; }
  // M12: romBuild (a shell command) and an out-of-folder `rom` run BEFORE the doctor, because the doctor needs the ROM to be in the game folder
  const romCode = prepareRom();
  if (romCode !== 0) return romCode;
  const report = await doctorReport({ kit, root: KIT_ROOT, projectRoot: PROJECT_ROOT, cwd: process.cwd(), game: opts.game ?? null });
  process.stdout.write(report.text);
  if (report.code !== 0) {
    process.stderr.write(`${command} ${SUITE} all: the doctor found errors, nothing was built\n`);
    return report.code;
  }
  const { code } = runBuildAll({
    isOwn: ownFilter(opts.game ?? null),
    root: PROJECT_ROOT, distDir: PATHS.dist, command, game: opts.game ?? null, os: opts.os ?? hostOs(), hasListing: gameHasListing(opts.game ?? null), doctorText: report.text,
    freeBytes: () => pkgFree(os.tmpdir()),   // source-audit: allow (the free disk where scratch goes)
    spawn: (step, fd) => spawnCli(step.args, { stdio: ['ignore', fd, fd], cwd: process.cwd() }),
    out: (s) => process.stdout.write(`${s}\n`), err: (s) => process.stderr.write(`${command} ${SUITE} all: ${s}\n`),
  });
  return code;
}

// romBuild, then the ROM path copy: returns 0, or the exit code of the failing romBuild / 1 for a missing ROM file
function prepareRom() {
  const raw = resolved.raw;
  const rb = runRomBuild({ command: raw.romBuild ?? null, cwd: PROJECT_ROOT, spawn: (c, cwd) => spawnSync(c, { cwd, shell: true, stdio: 'inherit' }) });
  if (rb.ran) process.stdout.write(`rom build (${raw.romBuild}): ${rb.status === 0 ? 'ok' : `FAILED (exit ${rb.status})`}\n`);
  if (rb.status !== 0) { process.stderr.write(`${command} ${SUITE} all: romBuild failed (exit ${rb.status}), nothing was built\n`); return rb.status || 1; }
  try {
    const r = resolveRomSource({ config: raw, paths: PATHS, projectRoot: PROJECT_ROOT });
    if (r.copied) process.stdout.write(`rom ${path.relative(PROJECT_ROOT, r.source)} copied to ${path.relative(PROJECT_ROOT, r.dest)}\n`);
  } catch (err) {
    if (!(err instanceof RomSourceError)) throw err;
    process.stderr.write(`${command} ${SUITE} all: ${err.message}\n`);
    return 1;
  }
  return 0;
}

// the predicate `build all` lists outputs with: only this game's own files under paths.dist
function ownFilter(game) {
  const { dir } = resolveGameFolder({ cwd: process.cwd(), game, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS });
  const { config } = loadConfig(dir, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
  return ownOutputs({ root: PROJECT_ROOT, config, kit, dist: PATHS.dist, hasListing: listGameFolder(dir, { kit }).itchListing != null }).isOwn;
}

// A game folder without itch-listing.md is only a doctor warning, so the build goes on without the itch page text.
function gameHasListing(game) {
  const { dir } = resolveGameFolder({ cwd: process.cwd(), game, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS });
  return listGameFolder(dir, { kit }).itchListing != null;
}

// Parses --name <v> / --name=<v> for the allowed names; returns { opts } or { error }.
function parseOpts(args, allowed) {
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const m = a.match(/^--([\w-]+)(?:=(.*))?$/);
    if (!m || !allowed.includes(m[1])) return { error: `unknown option ${a}` };
    const v = m[2] ?? args[++i];
    if (v === undefined || v === '') return { error: `--${m[1]} needs a value` };
    opts[m[1]] = v;
  }
  return { opts };
}

const inProject = (p) => { const r = path.relative(PROJECT_ROOT, p); return !r.startsWith('..') && !path.isAbsolute(r); };

// an older output moves aside through the one shared mover (never deleted): tmp/safe-to-delete/<bucket>/ or beside it
const moveAside = (file, bucket = 'single-file') => moveAsideTo(file, bucket, { root: PROJECT_ROOT });

const pkgFree = (dir) => { const st = fs.statfsSync(dir); return st.bavail * st.bsize; };

const ALL_USAGE = `  ${command} build all [--game <dir>] [--os mac|win|all]   # doctor, icon, single, itch zip + images + listing, rom zip, electron build; a log under <tmpdir>/<project folder>/builds/`;

const SINGLE_USAGE = `  ${command} build single [--game <dir>] [--out <dir>]   # doctor, then dist/single-file/<slug>.html (or <dir>/<slug>.html)`;

// build single: the doctor (errors stop the build, exit 1), then the page in memory, then one write.
async function buildSingle(args) {
  const { opts, error } = parseOpts(args, ['game', 'out']);
  if (error) { process.stderr.write(`${command} ${SUITE} single: ${error}\nusage:\n${SINGLE_USAGE}\n`); return 2; }
  const report = await doctorReport({ kit, root: KIT_ROOT, projectRoot: PROJECT_ROOT, cwd: process.cwd(), game: opts.game ?? null });
  if (report.code !== 0) {
    process.stdout.write(report.text);
    process.stderr.write(`${command} ${SUITE} single: the doctor found errors, nothing was built\n`);
    return 1;
  }
  const warnings = report.outcome.warnings.length;
  process.stdout.write(`doctor: no errors${warnings ? `, ${warnings} warning${warnings === 1 ? '' : 's'} (${command} doctor shows them)` : ''}\n`);
  let built;
  try {
    const { dir } = resolveGameFolder({ cwd: process.cwd(), game: opts.game ?? null, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS });
    built = buildSingleFile({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: dir, kit });
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} single: ${err.message}\n`);
    return 1;
  }
  const outFile = opts.out ? path.resolve(process.cwd(), opts.out, path.basename(built.outFile)) : path.resolve(PROJECT_ROOT, built.outFile);
  const shown = inProject(outFile) ? path.relative(PROJECT_ROOT, outFile) : outFile;
  const bytes = Buffer.from(built.html, 'utf8');
  if (fs.existsSync(outFile) && fs.readFileSync(outFile).equals(bytes)) {
    process.stdout.write(`unchanged ${shown} (${bytes.length} bytes, ${built.modules.length} modules)\n`);
    return 0;
  }
  const aside = fs.existsSync(outFile) ? moveAside(outFile) : null;
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, bytes);
  process.stdout.write(`wrote ${shown} (${bytes.length} bytes, ${built.modules.length} modules, ROM ${built.romFile})\n`);
  if (aside) process.stdout.write(`the previous file moved to ${inProject(aside) ? path.relative(PROJECT_ROOT, aside) : aside}\n`);
  return 0;
}

const CHECK_USAGE = `  ${command} build check [--dist <dir>]   # rebuild each dist/single-file/*.html in memory, byte-compare`;

// build check: the staleness guard (L7). Reads only.
function buildCheck(args) {
  const { opts, error } = parseOpts(args, ['dist']);
  if (error) { process.stderr.write(`${command} ${SUITE} check: ${error}\nusage:\n${CHECK_USAGE}\n`); return 2; }
  const distDir = opts.dist ? path.resolve(process.cwd(), opts.dist) : path.join(PATHS.dist, 'single-file');
  const results = checkSingleFiles({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, distDir, kit });
  const shownDir = inProject(distDir) ? path.relative(PROJECT_ROOT, distDir) : distDir;
  if (results.length === 0) {
    // the committed file is the artifact (L7): a missing or emptied folder is a failure, not "nothing to do"
    process.stderr.write(`build check: no single file in ${shownDir}${fs.existsSync(distDir) ? '' : ' (the folder does not exist)'}; build one with ${command} build single\n`);
    return 1;
  }
  let bad = 0;
  for (const r of results) {
    const line = `${r.status.padEnd(6)} ${shownDir}/${r.file}: ${r.message}\n`;
    if (r.status === 'fresh') process.stdout.write(line);
    else { bad++; process.stderr.write(line); }
  }
  if (bad) process.stderr.write(`build check: ${bad} of ${results.length} single file${results.length === 1 ? '' : 's'} out of date with the source\n`);
  return bad ? 1 : 0;
}

const ICON_USAGE = `  ${command} build icon [--game <dir>]   # dist/electron/build/<slug>-icon-1024.png, <slug>-favicon-512.png, icon.png`;

// build icon: no doctor (the icon check is a warning), the three sizes into dist/electron/build/. Existing
// different files move to tmp/safe-to-delete/icon/; identical ones are left alone.
async function buildIcon(args) {
  const { opts, error } = parseOpts(args, ['game']);
  if (error) { process.stderr.write(`${command} ${SUITE} icon: ${error}\nusage:\n${ICON_USAGE}\n`); return 2; }
  let plan;
  try {
    const { dir } = resolveGameFolder({ cwd: process.cwd(), game: opts.game ?? null, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS });
    const listing = listGameFolder(dir, { kit });
    const { config } = loadConfig(dir, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
    plan = { ...planIcons({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: dir, kit, listing, config }), dir };
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} icon: ${err.message}\n`);
    return 1;
  }
  let chromium;
  try {
    ({ chromium } = await importFromKit(kit, '@playwright/test', { projectRoot: PROJECT_ROOT }));
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} icon: needs the @playwright/test dev dependency (npm install): ${err.message}\n`);
    return 1;
  }
  let rendered;
  try {
    rendered = await renderAll({ plan, chromium });
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} icon: the render failed: ${err.message}\n`);
    return 1;
  }
  process.stdout.write(`icon source: ${inProject(plan.source.file) ? path.relative(PROJECT_ROOT, plan.source.file) : path.relative(KIT_ROOT, plan.source.file)} (${plan.source.kind === 'fallback' ? "the kit's fallback, the game has no icon" : plan.source.kind})\n`);
  for (const r of rendered) {
    const out = path.resolve(PROJECT_ROOT, r.file);
    if (fs.existsSync(out) && fs.readFileSync(out).equals(r.bytes)) {
      process.stdout.write(`unchanged ${r.file} (${r.size} x ${r.size}, ${r.bytes.length} bytes)\n`);
      continue;
    }
    if (fs.existsSync(out)) {
      const aside = moveAside(out, 'icon');
      process.stdout.write(`the previous ${r.file} moved to ${inProject(aside) ? path.relative(PROJECT_ROOT, aside) : aside}\n`);
    }
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, r.bytes);
    process.stdout.write(`wrote ${r.file} (${r.size} x ${r.size}, ${r.bytes.length} bytes)\n`);
  }
  return 0;
}

const ITCH_USAGE = `  ${command} build itch [--game <dir>]   # itch zip, itch images, itch listing, in that order`;

// build itch: the three itch verbs in order through the dispatcher's own router, stopping at the first failure
function buildItch(args) {
  const { opts, error } = parseOpts(args, ['game']);
  if (error) { process.stderr.write(`${command} ${SUITE} itch: ${error}\nusage:\n${ITCH_USAGE}\n`); return 2; }
  for (const { verb, skip } of itchVerbs({ hasListing: gameHasListing(opts.game ?? null), command })) {
    process.stdout.write(`== ${command} itch ${verb}\n`);
    if (skip) { process.stdout.write(`skipped: ${skip}\n`); continue; }
    const r = spawnCli(['itch', verb, ...args], { stdio: 'inherit' });
    if (r.status !== 0) { process.stderr.write(`${command} ${SUITE} itch: itch ${verb} failed (exit ${r.status}), stopping\n`); return r.status || 1; }
  }
  return 0;
}

const ROM_USAGE = `  ${command} build rom [--game <dir>]   # the doctor, then dist/rom/<slug>-rom.zip: the raw ROM, a how-to-run note and licenses/`;

// build rom: the doctor (errors stop it, exit 1), then the ROM zip (the ROM, HOW-TO-RUN.txt, licenses/), an older different zip moved aside
async function buildRom(args) {
  const { opts, error } = parseOpts(args, ['game']);
  if (error) { process.stderr.write(`${command} ${SUITE} rom: ${error}\nusage:\n${ROM_USAGE}\n`); return 2; }
  const report = await doctorReport({ kit, root: KIT_ROOT, projectRoot: PROJECT_ROOT, cwd: process.cwd(), game: opts.game ?? null });
  if (report.code !== 0) {
    process.stdout.write(report.text);
    process.stderr.write(`${command} ${SUITE} rom: the doctor found errors, nothing was built\n`);
    return 1;
  }
  try {
    const { dir } = resolveGameFolder({ cwd: process.cwd(), game: opts.game ?? null, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS });
    const listing = listGameFolder(dir, { kit });
    const { config } = loadConfig(dir, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
    const plan = planRomZip({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: dir, kit, listing, config });
    const outDir = path.resolve(PROJECT_ROOT, path.dirname(namesFor(kit).outputNames(config, { projectRoot: PROJECT_ROOT }).romZip));
    const r = writeRomZip({ root: PROJECT_ROOT, plan, outDir, moveAside: (f) => moveAside(f, 'rom-zip') });
    const shown = inProject(r.zipFile) ? path.relative(PROJECT_ROOT, r.zipFile) : r.zipFile;
    process.stdout.write(`${r.unchanged ? 'unchanged' : 'zip ->'} ${shown} ${r.bytes} bytes (${r.names.length} files)\n`);
    for (const n of r.names) process.stdout.write(`  ${n}\n`);
    if (r.aside) process.stdout.write(`the previous zip moved to ${inProject(r.aside) ? path.relative(PROJECT_ROOT, r.aside) : r.aside}\n`);
    return 0;
  } catch (err) {
    if (!(err instanceof RomZipError)) throw err;
    process.stderr.write(`${command} ${SUITE} rom: ${err.message}\n`);
    return 1;
  }
}

const ELECTRON_USAGE = `  ${command} build electron [--game <dir>] [--os mac|win] [--arch x64,arm64]   # ${command} electron build: the desktop zips into dist/electron/`;

// build electron: <command> electron build through the dispatcher's own router (it stages, packages, zips and checks)
function buildElectron(args) {
  const { error } = parseOpts(args, ['game', 'os', 'arch']);
  if (error) { process.stderr.write(`${command} ${SUITE} electron: ${error}\nusage:\n${ELECTRON_USAGE}\n`); return 2; }
  const r = spawnCli(['electron', 'build', ...args], { stdio: 'inherit' });
  return r.status ?? 1;
}

const VERBS = {
  "all"          : { summary: "doctor, icon, single, itch, electron, in that order, with a build log", usage: ALL_USAGE, run: buildAll },
  "single"       : { summary: "dist/single-file/<slug>.html (the doctor first)", usage: SINGLE_USAGE, run: buildSingle },
  "itch"         : { summary: "dist/itch-io/<slug>-html5.zip, the images and the listing (itch zip, images, listing)", usage: ITCH_USAGE, run: buildItch },
  "rom"          : { summary: "dist/rom/<slug>-rom.zip: the raw ROM, a how-to-run note and the licences (the doctor first)", usage: ROM_USAGE, run: buildRom },
  "electron"     : { summary: `the desktop zips into dist/electron/ (${command} electron build) [--os mac|win]`, usage: ELECTRON_USAGE, run: buildElectron },
  "check"        : { summary: "rebuild in memory, byte-compare the committed outputs (staleness)", usage: CHECK_USAGE, run: buildCheck },
  "icon"         : { summary: "rasterise the icon source into every size", usage: ICON_USAGE, run: buildIcon },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — build the artifacts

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

// a verb may be async (build icon drives a browser); the code is set once it settles
Promise.resolve(main(process.argv)).then((code) => { process.exitCode = code; });
