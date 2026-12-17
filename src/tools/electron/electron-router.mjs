#!/usr/bin/env node
/**
 * electron-router.mjs — the `electron` suite router for the CLI dispatcher: the unsigned desktop apps.
 *
 * PURPOSE
 *   Owns this suite's verb table. The dispatcher (../dispatcher.mjs) spawns this file with everything after the suite
 *   name. A verb is one entry in VERBS: { summary, usage, run(args) → exit code or a promise of one }. The work lives in
 *   src/build/electron-app.mjs (the app folder) and src/build/electron-package.mjs (electron-builder, the zip folder,
 *   the zip, the checks); this file parses options, prints, and moves older zips aside. Bare `<command> electron` prints
 *   the help. All heavy work runs in a run folder under os.tmpdir()/<project folder>/electron/<run>/, never in the project.
 *
 * USAGE
 *   <command> electron stage [--game <dir>] [--out <dir>]
 *                               # the app folder electron-builder packs: main.js, window-state.js, app/index.html (the
 *                               #   single file, which must be fresh), package.json; into <dir> (absolute or relative,
 *                               #   new or empty) or a new run folder. Prints where.
 *   <command> electron build [--game <dir>] [--os mac|win] [--arch x64,arm64] [--no-zip]
 *                               # stage, then electron-builder's `dir` target for each target (mac arm64 and x64, win x64
 *                               #   and arm64; --os / --arch narrow it), then the zip for each (as `zip`). A Windows
 *                               #   arch that fails is skipped with a warning; exit 1 only if a mac arch fails or nothing
 *                               #   built. --no-zip stops after electron-builder and keeps the run folder for `zip --run`.
 *                               #   The run folder is removed at the end otherwise.
 *   <command> electron zip --run <dir> [--game <dir>] [--os mac|win] [--arch …]
 *                               # zip the apps a `build --no-zip` left in <dir>: the folder "<names.desktopFolder>/" with
 *                               #   the app, README.txt and the licence files from notices.mjs (Electron's own from its
 *                               #   release zip), zipped (mac: ditto -c -k --keepParent; win: tar -a -cf), checked
 *                               #   (assertZipContains, app.asar's contents), written to dist/electron/<names.desktopZip>.
 *                               #   Older zips of this game for that OS move to tmp/safe-to-delete/electron/ first.
 *                               #   The run folder named by --run is never deleted by this kit: its path is printed and it is left
 *                               #   for the OS to clear. (build removes its own run folder itself, on exit 0.)
 *   <command> electron test [--game <dir> | --sample] [playwright args…]
 *                               # the _electron suite (src/tests/electron/): unzips the host's mac zip and launches it
 *   <command> electron --help
 *
 * Windows builds are cross-built on macOS and NOT run here: try them on a real Windows machine before shipping.
 *
 * EXIT CODES
 *   0 ok or help; 1 a refusal, a failed build or a failed check; 2 unknown verb or bad usage.
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { resolveGameFolder, listGameFolder } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { iconNames, namesFor, DESKTOP_TARGETS } from '../../build/names.mjs';
import { importFromKit, resolveFromKit } from '../../kit/kit-require.mjs';
import { sdkPath } from '../../kit/sdk-paths.mjs';
import { routerKit } from '../lib/router-kit.mjs';
import { buildSingleFile } from '../../build/single-file.mjs';
import { stageApp } from '../../build/electron-app.mjs';
import { moveAside as moveAsideTo } from '../../build/move-aside.mjs';
import * as pkg from '../../build/electron-package.mjs';
import { parseTestArgs } from './test-options.mjs';

const SUITE = 'electron';
const DEFAULT_VERB = null;
const { kit, command, root: KIT_ROOT, projectRoot: PROJECT_ROOT, bin, spawnCli, paths: PATHS } = await routerKit();   // CONSOLE_KIT_ROOT aims it at a fake kit root, CONSOLE_KIT_PROJECT at a user project
const { loadConfig } = configFor(kit);
const { outputNames } = namesFor(kit);
const FLAGS = ['no-zip'];

const out = (s) => process.stdout.write(`${s}\n`);
const warn = (s) => process.stderr.write(`${command} ${SUITE}: WARNING: ${s}\n`);
const mb = (n) => `${(n / 1024 ** 2).toFixed(1)} MB`;
const inProject = (p) => { const r = path.relative(PROJECT_ROOT, p); return !r.startsWith('..') && !path.isAbsolute(r); };
const shown = (p) => (inProject(p) ? path.relative(PROJECT_ROOT, p) : p);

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
  if (opts.os && !['mac', 'win'].includes(opts.os)) return { error: `--os is mac or win, not ${opts.os}` };
  if (opts.arch && !opts.arch.split(',').every((a) => ['x64', 'arm64'].includes(a))) return { error: `--arch is x64, arm64 or both (x64,arm64), not ${opts.arch}` };
  return { opts };
}

function targetsOf(opts) {
  const arches = opts.arch ? opts.arch.split(',') : null;
  return DESKTOP_TARGETS.filter((t) => (!opts.os || t.os === opts.os) && (!arches || arches.includes(t.arch)));
}

// an older zip moves aside through the one shared mover (never deleted): tmp/safe-to-delete/electron/ or beside it
const moveAside = (file) => moveAsideTo(file, 'electron', { root: PROJECT_ROOT });

// the game folder, its config, and a fresh single file: what every packaging verb needs
function setup(verb, args, allowed) {
  const { opts, error } = parseOpts(args, allowed);
  if (error) { process.stderr.write(`${command} ${SUITE} ${verb}: ${error}\nusage:\n${VERBS[verb].usage}\n`); return { code: 2 }; }
  try {
    const { dir } = resolveGameFolder({ cwd: process.cwd(), game: opts.game ?? null, root: KIT_ROOT, projectRoot: PROJECT_ROOT, kit, paths: PATHS });
    const listing = listGameFolder(dir, { kit });
    const { config, harnessVersion } = loadConfig(dir, { harnessRoot: KIT_ROOT, projectRoot: PROJECT_ROOT });
    const single = path.resolve(PROJECT_ROOT, outputNames(config, { projectRoot: PROJECT_ROOT }).singleFile);
    if (!fs.existsSync(single)) throw new Error(`${shown(single)} does not exist: build it first (${command} build single)`);
    if (!Buffer.from(buildSingleFile({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: dir, kit }).html, 'utf8').equals(fs.readFileSync(single))) {
      throw new Error(`${shown(single)} is out of date with the source: rebuild it first (${command} build single)`);
    }
    return { opts, dir, listing, config, harnessVersion, single };
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} ${verb}: ${err.message}\n`);
    return { code: 1 };
  }
}

// the game's 1024 icon (the window's icon and the app's), rendered by `<command> build icon` when it is not there yet; null on failure
function ensureIcon(s) {
  const icon = path.resolve(PROJECT_ROOT, iconNames(s.config, { projectRoot: PROJECT_ROOT }).electron.file);
  if (!fs.existsSync(icon)) {
    out(`${shown(icon)} is missing: running ${command} build icon first`);
    const r = spawnCli(['build', 'icon', '--game', s.dir], { stdio: 'inherit' });
    if (r.status !== 0) return null;
  }
  return icon;
}

// ---- stage

function electronStage(args) {
  const s = setup('stage', args, ['game', 'out']);
  if (s.code) return s.code;
  try {
    let dir;
    if (s.opts.out) dir = path.resolve(process.cwd(), s.opts.out);
    else dir = path.join(pkg.createRun({ root: PROJECT_ROOT }).dir, 'app');
    const icon = ensureIcon(s);
    if (!icon) return 1;
    const r = stageApp({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: s.dir, kit, dir, singleFile: s.single, icon });
    out(`staged ${r.pkg.productName} ${r.pkg.version} in ${shown(r.dir)}: ${r.files.join(', ')}`);
    out(`scheme ${r.pkg.consoleKit.scheme}://app, content ${r.pkg.consoleKit.size.width} x ${r.pkg.consoleKit.size.height} (min ${r.pkg.consoleKit.min.width} x ${r.pkg.consoleKit.min.height})`);
    return 0;
  } catch (err) {
    process.stderr.write(`${command} ${SUITE} stage: ${err.message}\n`);
    return 1;
  }
}

// ---- build

async function electronBuild(args) {
  const s = setup('build', args, ['game', 'os', 'arch', 'no-zip']);
  if (s.code) return s.code;
  let eb;
  try { eb = await importFromKit(kit, 'electron-builder', { projectRoot: PROJECT_ROOT }); } catch (err) {
    process.stderr.write(`${command} ${SUITE} build: needs the electron-builder dev dependency (npm install): ${err.message}\n`);
    return 1;
  }
  process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false';   // never look for a signing identity (E8)
  const icon = ensureIcon(s);
  if (!icon) return 1;
  let version;
  try { version = pkg.electronVersion(KIT_ROOT); } catch (err) { process.stderr.write(`${command} ${SUITE} build: ${err.message}\n`); return 1; }
  const runFolder = pkg.createRun({ root: PROJECT_ROOT, removeOnSuccess: true });   // the module removes it itself when this process exits 0
  out(`run folder ${runFolder.dir}`);
  const appDir = path.join(runFolder.dir, 'app');
  stageApp({ root: KIT_ROOT, projectRoot: PROJECT_ROOT, gameDir: s.dir, kit, dir: appDir, singleFile: s.single, icon });
  const copyright = /<[^<>]+>/.test(s.config.copyright) ? undefined : s.config.copyright;
  const built = [];
  const skipped = [];
  let failure = null;
  for (const t of targetsOf(s.opts)) {
    const label = `${t.os} ${t.arch}`;
    try {
      const free = pkg.freeBytes(runFolder.dir);
      if (free < pkg.MIN_FREE_BYTES) throw new Error(`only ${mb(free)} free under ${runFolder.dir}, want ${mb(pkg.MIN_FREE_BYTES)}`);
      const platform = t.os === 'mac' ? 'darwin' : 'win32';
      const distZip = pkg.findElectronZip(version, platform, t.arch);
      out(`== ${label}: electron-builder ${t.os === 'mac' ? 'mac' : 'win'} dir target, unsigned, Electron ${version}${distZip ? ` from ${distZip}` : ' (download)'}`);
      const outDir = path.join(runFolder.dir, `eb-${t.os}-${t.arch}`);
      const app = await pkg.buildTarget({
        eb, appDir, out: outDir, os: t.os, arch: t.arch, appId: s.config.desktop.appId, productName: s.config.desktop.appName,
        copyright, electronVersion: version, icon, electronDist: distZip ? path.dirname(distZip) : undefined,
      });
      built.push({ ...t, app, distZip: distZip ?? pkg.findElectronZip(version, platform, t.arch) });
      out(`${label}: built ${app}`);
    } catch (err) {
      if (t.os === 'win') { warn(`Windows ${t.arch} skipped: ${err.message}`); skipped.push(`win-${t.arch}`); continue; }
      failure = err;
      break;
    }
  }
  fs.writeFileSync(path.join(runFolder.dir, 'run.json'), `${JSON.stringify({ built: built.map(({ os, arch, app, distZip }) => ({ os, arch, app, distZip })), skipped }, null, 2)}\n`);
  if (failure || built.length === 0) {
    process.stderr.write(`${command} ${SUITE} build: ${failure ? failure.message : 'nothing built'}\n`);
    out(`the run folder is kept for a look: ${runFolder.dir}`);
    return 1;
  }
  if (s.opts['no-zip']) {
    runFolder.keep();
    out(`built ${built.map((b) => `${b.os}-${b.arch}`).join(', ')}; zip them with: ${command} electron zip --run ${runFolder.dir}`);
    return 0;
  }
  const code = await zipRun({ s, runFolder, built });
  if (code !== 0) out(`the run folder is kept for a look: ${runFolder.dir}`);
  if (skipped.length) warn(`skipped: ${skipped.join(', ')}`);
  return code;
}

// ---- zip

async function electronZip(args) {
  const s = setup('zip', args, ['game', 'os', 'arch', 'run']);
  if (s.code) return s.code;
  if (!s.opts.run) { process.stderr.write(`${command} ${SUITE} zip: --run <dir> is required (a folder \`electron build --no-zip\` printed)\nusage:\n${ZIP_USAGE}\n`); return 2; }
  let runFolder;
  let built;
  try {
    runFolder = pkg.openRun(path.resolve(process.cwd(), s.opts.run), { root: PROJECT_ROOT });
    built = JSON.parse(fs.readFileSync(path.join(runFolder.dir, 'run.json'), 'utf8')).built;
  } catch (err) { process.stderr.write(`${command} ${SUITE} zip: ${err.message}\n`); return 1; }
  const want = targetsOf(s.opts);
  built = built.filter((b) => want.some((t) => t.os === b.os && t.arch === b.arch) && fs.existsSync(b.app));
  if (built.length === 0) { process.stderr.write(`${command} ${SUITE} zip: no built app for those targets in ${runFolder.dir}\n`); return 1; }
  const code = await zipRun({ s, runFolder, built });
  if (code === 0) out(`the run folder is left where it is (this kit never deletes a folder you name): ${runFolder.dir}`);
  return code;
}

async function zipRun({ s, runFolder, built }) {
  const distDir = path.join(PATHS.dist, 'electron');
  const done = [];
  for (const b of built) {
    const label = `${b.os} ${b.arch}`;
    try {
      for (const f of pkg.olderZips(distDir, s.config, b.os, b.arch, kit)) out(`moved the older ${f} to ${shown(moveAside(path.join(distDir, f)))}`);   // only this arch's: the other arch's zip stays
      const plan = pkg.planZip({ root: KIT_ROOT, gameDir: s.dir, kit, config: s.config, harnessVersion: s.harnessVersion, listing: s.listing, os: b.os, arch: b.arch });
      const stageDir = path.join(runFolder.dir, `stage-${b.os}-${b.arch}`);
      const { folder, notes } = pkg.assembleFolder({ plan, app: b.app, stageDir, electronZip: b.distZip });
      for (const n of notes) warn(`${label}: ${n}`);
      const tmpZip = path.join(runFolder.dir, plan.zipName);
      pkg.zipFolder(b.os, folder, tmpZip);
      const problems = [...pkg.assertZipContains(tmpZip, plan.expect), ...await pkg.inspectAsar(tmpZip, plan.asar, { single: s.single, version: s.config.version, kit, projectRoot: PROJECT_ROOT })];
      if (problems.length) throw new Error(`${plan.zipName} is not right:\n  ${problems.join('\n  ')}`);
      const dest = path.resolve(PROJECT_ROOT, plan.zipRel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(tmpZip, `${dest}.partial`);
      fs.renameSync(`${dest}.partial`, dest);
      const bytes = fs.statSync(dest).size;
      done.push({ zip: shown(dest), bytes });
      out(`${label}: ${shown(dest)} (${mb(bytes)}), unzips to "${plan.folder}/", checked: ${plan.expect.length} paths, app.asar ok`);
    } catch (err) {
      if (b.os === 'win') { warn(`Windows ${b.arch} skipped: ${err.message}`); continue; }
      process.stderr.write(`${command} ${SUITE}: ${label}: ${err.message}\n`);
      return 1;
    }
  }
  if (done.length === 0) { process.stderr.write(`${command} ${SUITE}: no zip was written\n`); return 1; }
  out(`done: ${done.map((d) => `${d.zip} (${mb(d.bytes)})`).join(', ')}`);
  if (built.some((b) => b.os === 'win')) warn('the Windows zips were built on macOS and NOT run: try each on a real Windows machine before shipping.');
  out('unsigned on purpose: README.txt in each zip says how to open it (Open Anyway / More info -> Run anyway).');
  return 0;
}

// ---- test

// --game <dir> (or --game=<dir>) is ours: it points the suite at that game folder's zips (CONSOLE_KIT_GAME); --sample points it at the kit's
// example/ game instead (CONSOLE_KIT_SAMPLE); with neither the suite checks paths.game, as the build does. The rest goes to Playwright
function electronTest(args) {
  const { rest, game, sample, error } = parseTestArgs(args);
  if (error) { process.stderr.write(`${command} ${SUITE} test: ${error}\nusage:\n${TEST_USAGE}\n`); return 2; }
  const pw = resolveFromKit(kit, '@playwright/test/package.json', { projectRoot: PROJECT_ROOT });
  if (!pw) { process.stderr.write(`${command} ${SUITE} test: needs the @playwright/test dev dependency (npm install)\n`); return 1; }
  const cli = path.join(path.dirname(pw.path), 'cli.js');
  const env = { ...process.env, CONSOLE_KIT_ROOT: KIT_ROOT, ...(PROJECT_ROOT !== KIT_ROOT ? { CONSOLE_KIT_PROJECT: PROJECT_ROOT } : {}), ...(game ? { CONSOLE_KIT_GAME: path.resolve(process.cwd(), game) } : {}), ...(sample ? { CONSOLE_KIT_SAMPLE: '1' } : {}) };
  const r = spawnSync(process.execPath, [cli, 'test', '--config', sdkPath('src/tests/electron/playwright.config.mjs'), ...rest], { stdio: 'inherit', cwd: PROJECT_ROOT, env });
  if (r.error) { process.stderr.write(`${command} ${SUITE} test: ${r.error.message}\n`); return 1; }
  return r.status ?? 1;
}

const STAGE_USAGE = `  ${command} electron stage [--game <dir>] [--out <dir>]`;
const BUILD_USAGE = `  ${command} electron build [--game <dir>] [--os mac|win] [--arch x64,arm64] [--no-zip]`;
const ZIP_USAGE = `  ${command} electron zip --run <dir> [--game <dir>] [--os mac|win] [--arch x64,arm64]`;
const TEST_USAGE = `  ${command} electron test [--game <dir> | --sample] [playwright args…]   # build the zips first (electron build --os mac); the game folder is paths.game, as for the build; --sample checks the kit's example/ game`;

const VERBS = {
  build: { summary: 'electron-builder for each target, then the zips into dist/electron/', usage: BUILD_USAGE, run: electronBuild },
  stage: { summary: 'assemble the app folder (shell, single file, package.json) under os.tmpdir()', usage: STAGE_USAGE, run: electronStage },
  zip: { summary: 'zip each built app with its README and licences, and check each zip', usage: ZIP_USAGE, run: electronZip },
  test: { summary: 'boot the built app and check origin, save and links (Playwright _electron)', usage: TEST_USAGE, run: electronTest },
};

function help() {
  const lines = Object.entries(VERBS).map(([name, v]) => `  ${name.padEnd(14)}${v.summary}`);
  console.log(`${command} ${SUITE} — unsigned desktop apps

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

Promise.resolve(main(process.argv)).then((code) => { process.exitCode = code; });
