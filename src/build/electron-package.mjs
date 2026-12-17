/**
 * electron-package.mjs — packaging the desktop apps: electron-builder per target, the zip folder, the zip, the check
 * (electron.md E7, E8; layout-and-artifact.md L8, L11, L14). The `electron` router calls these; nothing here prints.
 *
 * Every heavy file lives in a run folder under os.tmpdir() (the shared project folder falls over under packaging churn).
 *   createRun({ root, tmp?, removeOnSuccess? }) → { name, dir, isMine(p), keep() }
 *       dir is an fs.mkdtempSync folder <realpath(os.tmpdir())>/<project folder>/electron/run-<YYYYMMDD-HHMMSS>-<pid>-XXXXXX/. With
 *       removeOnSuccess, the module's own exit handler removes it when the process exits 0 (one line, the os.tmpdir()
 *       check on it) unless keep() was called; nothing is exported that removes a folder. openRun(dir) returns
 *       { name, dir, isMine } for an existing run folder, to read from: it can delete nothing.
 *   electronVersion(root)          the exact version pinned in package.json devDependencies (throws on a range)
 *   findElectronZip(version, platform, arch, { cacheDirs? }) → absolute path of electron-v<version>-<platform>-<arch>.zip
 *       in Electron's download cache (or a folder one level down, where @electron/get keeps it), or null
 *   buildTarget({ eb, appDir, out, os, arch, appId, productName, copyright, electronVersion, icon, electronDist })
 *       → the unpacked app electron-builder left: <out>/mac-arm64|mac/<productName>.app, <out>/win-unpacked|win-arm64-unpacked
 *   planZip({ root, gameDir, kit, config, harnessVersion, listing, os, arch }) → { zipName, folder, appName, entries, readme, expect }
 *       entries [{ name, source?, bytes?, fromDist?, insideApp? }]: README.txt, the licence files from notices.mjs (under licenses/; Electron's
 *       own read from the release zip, `fromDist`), the privacy text and the game's pass-through files; expect is the
 *       list assertZipContains wants (the app binary, app.asar, every entry, Electron's licences where they belong).
 *   assembleFolder({ plan, app, stageDir, electronZip }) → the folder "<folder>/" holding the app (moved, not copied) and
 *       every entry; on Windows Electron's licences are checked next to the exe and copied there only if missing.
 *   zipFolder(os, folder, zipFile)   mac: `ditto -c -k --keepParent` (keeps the .app's symlinks and exec bits);
 *       win: `tar -a -cf` (bsdtar picks zip from the name)
 *   assertZipContains(zipFile, expect) → [problems]: one top folder, every expected path present
 *   inspectAsar(zipFile, asarPath, { single, version, shellDir, kit }) → [problems]: app.asar holds exactly APP_FILES,
 *       app/index.html is the single file byte for byte, package.json carries the version, and (with shellDir, the
 *       src/electron/ folder) main.js and window-state.js are the shell's byte for byte (needs @electron/asar,
 *       electron-builder's own)
 *   olderZips(dir, config, os, arch?) → names in dir that are this game's desktop zips for os at any version, and for that
 *       arch when one is given (to move aside; a build of one arch leaves the other arch's zip where it is)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { buildNotices } from './notices.mjs';
import { namesFor, nameVars } from './names.mjs';
import { importAsar } from '../kit/kit-require.mjs';
import { ELECTRON_SHELL_DIR } from './layout.mjs';
import { scratchRoot, scratchDir } from './scratch-root.mjs';
import { builderConfig, APP_FILES } from '../electron/electron-builder.config.js';

export {
  PackageError, createRun, openRun, electronVersion, findElectronZip, buildTarget, planZip, assembleFolder,
  zipFolder, assertZipContains, inspectAsar, olderZips, listZip, readFromZip, freeBytes, MIN_FREE_BYTES,
};

class PackageError extends Error {}

const MIN_FREE_BYTES = 1.5 * 1024 ** 3;   // an unpacked app is ~270 MB and its zip ~110 MB; refuse to start a target with less
const freeBytes = (dir) => { const s = fs.statfsSync(dir); return s.bavail * s.bsize; };

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: opts.encoding ?? 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) throw new PackageError(r.error.code === 'ENOENT' ? `the system "${cmd}" command is not installed` : `${cmd}: ${r.error.message}`);
  if (r.status !== 0) throw new PackageError(`${cmd} ${args.join(' ')} failed (exit ${r.status}): ${String(r.stderr || r.stdout).trim().slice(0, 600)}`);
  return r.stdout;
}

// ---- the run folder under os.tmpdir()

const isInside = (child, parent) => { const r = path.relative(parent, child); return r !== '' && !r.startsWith('..') && !path.isAbsolute(r); };
// the real path of p, or of its nearest existing parent with the rest appended
function real(p) {
  let head = path.resolve(p); const tail = [];
  while (!fs.existsSync(head)) { tail.unshift(path.basename(head)); const up = path.dirname(head); if (up === head) break; head = up; }
  return path.join(fs.realpathSync(head), ...tail);
}

// A run folder is a mkdtemp folder this process made. It is removed only by the one line below, in this module, when this
// process exits with code 0 and the run asked for it (removeOnSuccess) and nobody called keep(). Nothing here takes a folder to remove.
function createRun({ root, tmp = os.tmpdir(), removeOnSuccess = false }) {   // source-audit: allow (tmp goes through scratchRoot below)
  const p2 = (n) => String(n).padStart(2, '0');
  const d = new Date();
  const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
  const parent = path.join(scratchRoot(root, { tmp }), 'electron');
  fs.mkdirSync(parent, { recursive: true });
  const runDir = fs.mkdtempSync(path.join(parent, `run-${stamp}-${process.pid}-`));
  const state = { clean: removeOnSuccess };
  process.once('exit', (code) => { if (state.clean && code === 0 && fs.existsSync(runDir) && fs.realpathSync(runDir).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(runDir, { recursive: true, force: true, maxRetries: 3 }); });
  const isMine = (p) => typeof p === 'string' && path.isAbsolute(p) && (real(p) === runDir || isInside(real(p), runDir));
  return { name: path.basename(runDir), dir: runDir, isMine, keep: () => { state.clean = false; } };
}

// an existing run folder, to read from: nothing that can remove it comes back (a folder named on the command line is never deleted by this kit)
function openRun(dir, { root }) {
  const r = real(dir);
  if (!fs.existsSync(r)) throw new PackageError(`${dir} does not exist`);
  const base = path.join(scratchRoot(root), 'electron');
  if (!isInside(r, base)) throw new PackageError(`${dir} is not a run folder under ${base}`);
  return { name: path.basename(r), dir: r, isMine: (p) => typeof p === 'string' && path.isAbsolute(p) && (real(p) === r || isInside(real(p), r)) };
}

// ---- Electron itself

function electronVersion(root) {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const v = pkg.dependencies?.electron ?? pkg.devDependencies?.electron;
  if (!/^\d+\.\d+\.\d+$/.test(v ?? '')) throw new PackageError(`package.json dependencies.electron or devDependencies.electron must be an exact version (E7), got ${JSON.stringify(v)}`);
  return v;
}

function cacheDirs() {
  const home = os.homedir();
  return [
    process.env.ELECTRON_CACHE,
    process.platform === 'darwin' ? path.join(home, 'Library/Caches/electron') : null,
    process.platform === 'win32' && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'electron/Cache') : null,
    process.platform === 'linux' ? path.join(process.env.XDG_CACHE_HOME || path.join(home, '.cache'), 'electron') : null,
  ].filter(Boolean);
}

function findElectronZip(version, platform, arch, { dirs = cacheDirs() } = {}) {
  const want = `electron-v${version}-${platform}-${arch}.zip`;
  for (const base of dirs) {
    if (!fs.existsSync(base)) continue;
    if (fs.existsSync(path.join(base, want))) return path.join(base, want);
    for (const sub of fs.readdirSync(base)) {
      const p = path.join(base, sub, want);
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}

// ---- electron-builder, one target

async function buildTarget({ eb, appDir, out, os: which, arch, appId, productName, copyright, electronVersion: version, icon, electronDist }) {
  const config = builderConfig({ appId, productName, copyright, electronVersion: version, electronDist, out, icon });
  const platform = which === 'mac' ? eb.Platform.MAC : eb.Platform.WINDOWS;
  await eb.build({ projectDir: appDir, targets: platform.createTarget(['dir'], eb.Arch[arch]), config, publish: 'never' });
  const candidates = which === 'mac'
    ? [path.join(out, arch === 'arm64' ? 'mac-arm64' : 'mac', `${productName}.app`)]
    : [path.join(out, arch === 'x64' ? 'win-unpacked' : `win-${arch}-unpacked`), path.join(out, 'win-unpacked')];
  const app = candidates.find((p) => fs.existsSync(p));
  if (!app) throw new PackageError(`electron-builder left no ${candidates.map((p) => path.relative(out, p)).join(' or ')} in ${out}`);
  return app;
}

// ---- what goes in a zip

function planZip({ root, gameDir, kit, config, harnessVersion, listing, os: which, arch }) {
  const { outputNames, renderName } = namesFor(kit);
  const names = outputNames(config, { os: which, arch });
  const notices = buildNotices({ root, gameDir, listing, config, harnessVersion, target: 'electron', os: which, arch, kit });
  if (notices.collisions.length) throw new PackageError(`the game folder has file(s) the zip writes itself: ${notices.collisions.join(', ')}`);
  const appName = config.desktop.appName;
  const entries = [{ name: 'README.txt', bytes: Buffer.from(notices.readme, 'utf8') }];
  for (const f of notices.licenceFiles) {
    if (f.owner === 'electron') { entries.push({ name: f.zipPath, fromDist: f.fromDist, insideApp: f.insideApp, leaf: f.name }); continue; }
    if (!f.source || !fs.existsSync(f.source)) throw new PackageError(`licence file ${f.name} has no source file (${f.source ?? 'none'})`);
    entries.push({ name: f.zipPath, source: f.source });
  }
  if (listing.privacy) entries.push({ name: path.posix.basename(listing.privacy), source: path.join(gameDir, listing.privacy) });
  for (const f of notices.passThrough) entries.push({ name: f.name, source: f.source });
  const F = names.desktopFolder;
  const appRel = which === 'mac' ? `${appName}.app` : appName;
  const expect = which === 'mac'
    ? [`${F}/${appRel}/Contents/MacOS/${appName}`, `${F}/${appRel}/Contents/Resources/app.asar`, `${F}/${appRel}/Contents/Info.plist`]
    : [`${F}/${appRel}/${appName}.exe`, `${F}/${appRel}/resources/app.asar`];
  for (const e of entries) expect.push(e.insideApp ? `${F}/${appRel}/${e.name}` : `${F}/${e.name}`);
  const asar = which === 'mac' ? `${F}/${appRel}/Contents/Resources/app.asar` : `${F}/${appRel}/resources/app.asar`;
  return { zipName: path.posix.basename(names.desktopZip), zipRel: names.desktopZip, folder: F, appName, appRel, entries, readme: notices.readme, expect, asar };
}

function assembleFolder({ plan, app, stageDir, electronZip }) {
  const folder = path.join(stageDir, plan.folder);
  fs.mkdirSync(folder, { recursive: true });
  const appDest = path.join(folder, plan.appRel);
  fs.renameSync(app, appDest);   // same disk (both under the run folder): a move, not a copy
  const notes = [];
  for (const e of plan.entries) {
    const dest = e.insideApp ? path.join(appDest, e.name) : path.join(folder, e.name);
    fs.mkdirSync(path.dirname(dest), { recursive: true });   // licenses/
    if (e.bytes) fs.writeFileSync(dest, e.bytes);
    else if (e.source) fs.copyFileSync(e.source, dest);
    else if (e.fromDist) {
      const loose = e.insideApp ? path.join(appDest, e.leaf) : null;   // electron-builder put it next to the exe: move it into licenses/ (a move, nothing deleted)
      if (loose && fs.existsSync(loose)) { fs.renameSync(loose, dest); continue; }
      if (!electronZip) throw new PackageError(`no Electron release zip to take ${e.name} from`);
      fs.writeFileSync(dest, run('unzip', ['-p', electronZip, e.fromDist], { encoding: 'buffer' }));
      if (e.insideApp) notes.push(`${e.leaf} was not next to the exe; copied from ${path.basename(electronZip)}`);
    }
  }
  return { folder, notes };
}

function zipFolder(which, folder, zipFile) {
  fs.mkdirSync(path.dirname(zipFile), { recursive: true });
  if (which === 'mac') run('ditto', ['-c', '-k', '--keepParent', folder, zipFile]);
  else run('tar', ['-a', '-cf', zipFile, '-C', path.dirname(folder), path.basename(folder)]);
}

// ---- checks on a built zip

const listZip = (zipFile) => run('unzip', ['-Z1', zipFile]).split('\n').filter(Boolean);
const readFromZip = (zipFile, name) => run('unzip', ['-p', zipFile, name.replace(/([[\]*?\\])/g, '\\$1')], { encoding: 'buffer' });

function assertZipContains(zipFile, expect) {
  const names = listZip(zipFile);
  const problems = [];
  const tops = new Set(names.map((n) => n.split('/')[0]));
  if (tops.size !== 1) problems.push(`the zip should unzip to one folder, it has ${tops.size} top-level entries: ${[...tops].slice(0, 5).join(', ')}`);
  const have = new Set(names);
  for (const want of expect) if (!have.has(want)) problems.push(`missing ${want}`);
  return problems;
}

async function inspectAsar(zipFile, asarPath, { single, version, shellDir = ELECTRON_SHELL_DIR, kit, projectRoot = kit.root }) {
  const asar = await importAsar(kit, { projectRoot });
  const dir = fs.mkdtempSync(path.join(scratchDir(projectRoot, 'asar'), 'run-'));
  try {
    const file = path.join(dir, 'app.asar');
    fs.writeFileSync(file, readFromZip(zipFile, asarPath));
    const problems = [];
    const files = asar.listPackage(file, { isPack: false }).map((p) => p.replace(/\\/g, '/').replace(/^\//, ''))
      .filter((p) => { try { return !asar.statFile(file, p).files; } catch { return true; } }).sort();
    if (JSON.stringify(files) !== JSON.stringify([...APP_FILES].sort())) problems.push(`app.asar should hold exactly ${APP_FILES.join(', ')}; it holds ${files.join(', ')}`);
    if (single && !asar.extractFile(file, 'app/index.html').equals(fs.readFileSync(single))) problems.push('app.asar app/index.html is not the single file byte for byte');
    for (const f of shellDir ? APP_FILES.filter((n) => n.endsWith('.js')) : []) {
      if (!asar.extractFile(file, f).equals(fs.readFileSync(path.join(shellDir, f)))) problems.push(`app.asar ${f} is not the SDK's src/electron/${f} byte for byte (a zip built before the shell changed: rebuild it)`);
    }
    const pkg = JSON.parse(asar.extractFile(file, 'package.json').toString('utf8'));
    if (version && pkg.version !== version) problems.push(`app.asar package.json version is ${pkg.version}, expected ${version}`);
    return problems;
  } finally {
    if (fs.realpathSync(dir).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(dir, { recursive: true, force: true });   // our own mkdtemp folder
  }
}

// every file in dir named like this game's desktop zip for `which`, whatever its version (and its arch unless one is given)
function olderZips(dir, config, which, arch, kit) {
  if (!fs.existsSync(dir)) return [];
  const { renderName } = namesFor(kit);
  const ANY = '\u0001';
  const tpl = renderName(config.names.desktopZip, nameVars({ slug: config.slug, version: ANY, title: config.title, os: which, arch: arch ?? ANY }));
  const re = new RegExp(`^${tpl.split(ANY).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]+')}$`);
  return fs.readdirSync(dir).filter((f) => re.test(f));
}
