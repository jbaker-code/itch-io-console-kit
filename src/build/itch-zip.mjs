/**
 * itch-zip.mjs — the itch.io HTML5 zip: what goes in, the limits, and the zip itself (conventions itch-io.md I1, I2).
 *
 * planItchZip({ root, gameDir, kit, listing?, config?, singleFile? }) → { slug, zipRel, singleFile, entries, notices }
 *   entries  [{ name, source?, bytes? }] in zip order: index.html (the single file, which must exist and be fresh),
 *            README.txt (notices.mjs, itch target), the licence files (notices.mjs) under licenses/, then the game's privacy text (the
 *            README points at it) and its pass-through files at their base names. Names are what the zip holds: flat, except the licence files in licenses/.
 *   singleFile  the built single file to ship; defaults to dist/single-file/<slug>.html under root (the tests pass a scratch one).
 *   Throws ItchZipError when the single file is missing or differs from a fresh build (run
 *   `build single`), when a licence source is missing, or when two pass-through files share a base name.
 *
 * checkLimits(files) → [string]   files: [{ name, size }]. One message per limit broken, each naming the limit:
 *   itch's 1,000 files, 500 MB extracted, 200 MB per file, 240-char paths (checked 2026-11-14), plus the kit's own
 *   rules: names are ASCII with no folder part (the licenses/ folder is the one allowed), and no two names differ only by case (itch's server is case-sensitive,
 *   a Mac's disk is not). The kit counts the files it adds itself (README, licences) because it passes them in.
 *
 * writeItchZip({ root, plan, outDir, moveAside }) → { zipFile, bytes, names, unchanged, aside }
 *   Stages the files under os.tmpdir() with a fixed modification time (so the same inputs give the same zip bytes),
 *   zips them (licenses/ kept, no other folders) with the system `zip -X -D -q` (there is no Node fallback: when `zip` is missing this throws and
 *   says so), writes dist/itch-io/<slug>-html5.zip, removes its own staging folder. An older, different zip is
 *   moved aside through `moveAside(file)` (the router moves it to tmp/safe-to-delete/), never deleted.
 *
 * writeZipEntries({ root, entries, zipRel, outDir, moveAside, limits?, scratchName? }) is the same writer for any entry list (the ROM zip uses it, with limits false).
 *
 * listZip(file) → [names]   `unzip -Z1`, sorted as stored. unzipTo(file, dir) extracts it with `unzip -q`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { listGameFolder } from './game-folder.mjs';
import { configFor } from './config.mjs';
import { namesFor } from './names.mjs';
import { buildNotices, LICENSES_DIR } from './notices.mjs';
import { buildSingleFile } from './single-file.mjs';
import { scratchDir } from './scratch-root.mjs';

export { ItchZipError, LIMITS, planItchZip, checkLimits, writeItchZip, writeZipEntries, listZip, unzipTo, STAGE_TIME };

class ItchZipError extends Error {}

// itch's HTML5 limits (itch-io.md I2, checked 2026-11-14)
const LIMITS = Object.freeze({ files: 1000, totalBytes: 500 * 1024 * 1024, fileBytes: 200 * 1024 * 1024, pathChars: 240 });
// every staged file gets this modification time, so a second run gives byte-identical zips (L5)
const STAGE_TIME = new Date('2000-01-01T12:00:00Z');

function planItchZip({ root, projectRoot = root, gameDir, kit, listing = listGameFolder(gameDir, { kit }), config: given = null, singleFile: givenSingle = null }) {
  const { loadConfig } = configFor(kit);
  const { config, harnessVersion } = given ? { config: given, harnessVersion: loadConfig(gameDir, { harnessRoot: root, projectRoot }).harnessVersion } : loadConfig(gameDir, { harnessRoot: root, projectRoot });
  const names = namesFor(kit).outputNames(config, { projectRoot });
  const singleFile = givenSingle ?? path.resolve(projectRoot, names.singleFile);
  if (!fs.existsSync(singleFile)) throw new ItchZipError(`${givenSingle ?? names.singleFile} does not exist: build it first (${kit.command} build single)`);
  const fresh = Buffer.from(buildSingleFile({ root, projectRoot, gameDir, kit }).html, 'utf8');
  if (!fresh.equals(fs.readFileSync(singleFile))) throw new ItchZipError(`${givenSingle ?? names.singleFile} is out of date with the source: rebuild it first (${kit.command} build single)`);
  const notices = buildNotices({ root, gameDir, listing, config, harnessVersion, target: 'itch', kit });
  if (notices.collisions.length) throw new ItchZipError(`the game folder has file(s) the zip writes itself: ${notices.collisions.join(', ')}`);
  const entries = [{ name: 'index.html', source: singleFile }, { name: 'README.txt', bytes: Buffer.from(notices.readme, 'utf8') }];
  for (const f of notices.licenceFiles) {
    if (!f.source || !fs.existsSync(f.source)) throw new ItchZipError(`licence file ${f.name} has no source file (${f.source ?? 'none'})`);
    entries.push({ name: f.zipPath, source: f.source });
  }
  // the README says the full privacy policy is "next to this README", so it ships under its own name
  if (listing.privacy) entries.push({ name: path.posix.basename(listing.privacy), source: path.join(gameDir, listing.privacy) });
  const seen = new Map(entries.map((e) => [e.name, e.name]));
  for (const f of notices.passThrough) {
    const base = path.posix.basename(f.name);
    if (seen.has(base)) throw new ItchZipError(`two files would both be ${base} in the flat zip: ${seen.get(base)} and ${f.name}`);
    seen.set(base, f.name);
    entries.push({ name: base, source: f.source });
  }
  return { slug: config.slug, zipRel: names.itchZip, singleFile, entries, notices };
}

function checkLimits(files) {
  const out = [];
  if (files.length > LIMITS.files) out.push(`itch allows at most ${LIMITS.files} files in an HTML5 zip, this one has ${files.length}`);
  const total = files.reduce((n, f) => n + f.size, 0);
  if (total > LIMITS.totalBytes) out.push(`itch allows at most 500 MB extracted, this zip is ${total} bytes`);
  for (const f of files) {
    if (f.size > LIMITS.fileBytes) out.push(`itch allows at most 200 MB for one file, ${f.name} is ${f.size} bytes`);
    if (f.name.length > LIMITS.pathChars) out.push(`itch allows paths of at most ${LIMITS.pathChars} characters, ${f.name.slice(0, 40)}... has ${f.name.length}`);
    const base = f.name.startsWith(`${LICENSES_DIR}/`) ? f.name.slice(LICENSES_DIR.length + 1) : f.name;   // the licenses/ folder is the one folder the zip has
    if (base.includes('/') || base.includes('\\')) out.push(`the zip must be flat apart from ${LICENSES_DIR}/ (no other folders), ${f.name} has a path`);
    if (!/^[\x20-\x7e]+$/.test(f.name)) out.push(`file names must be ASCII, "${f.name}" is not`);
  }
  const lower = new Map();
  for (const f of files) {
    const k = f.name.toLowerCase();
    if (lower.has(k) && lower.get(k) !== f.name) out.push(`${lower.get(k)} and ${f.name} differ only by case (itch's server is case-sensitive)`);
    lower.set(k, f.name);
  }
  return out;
}

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', ...opts });
  if (r.error) throw new ItchZipError(r.error.code === 'ENOENT' ? `the system "${cmd}" command is not installed, and this build has no Node zip writer` : `${cmd}: ${r.error.message}`);
  if (r.status !== 0) throw new ItchZipError(`${cmd} failed (exit ${r.status}): ${(r.stderr || r.stdout).trim()}`);
  return r.stdout;
}

const listZip = (file) => run('unzip', ['-Z1', file]).split('\n').filter(Boolean);
const unzipTo = (file, dir) => { run('unzip', ['-q', file, '-d', dir]); };

// stage the entries under os.tmpdir() with a fixed time and zip them with their folder (`licenses/`) intact; no directory entries (-D) so the bytes
// do not depend on a folder's own time. `limits` (default true) refuses what breaks itch's limits; `bucket` names the move-aside and scratch folders.
function writeZipEntries({ root, entries, zipRel, outDir, moveAside, limits = true, scratchName = 'itch-zip' }) {
  if (limits) {
    const broken = checkLimits(entries.map((e) => ({ name: e.name, size: e.bytes ? e.bytes.length : fs.statSync(e.source).size })));
    if (broken.length) throw new ItchZipError(`the zip is over itch's limits:\n  ${broken.join('\n  ')}`);
  }
  const stage = fs.mkdtempSync(path.join(scratchDir(root, scratchName), 'run-'));
  try {
    for (const e of entries) {
      const f = path.join(stage, e.name);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      if (e.bytes) fs.writeFileSync(f, e.bytes); else fs.copyFileSync(e.source, f);
      fs.utimesSync(f, STAGE_TIME, STAGE_TIME);
    }
    const built = path.join(stage, '.built.zip');   // inside our stage folder, so the one cleanup below takes it too
    run('zip', ['-q', '-X', '-D', built, ...entries.map((e) => e.name)], { cwd: stage });
    const bytes = fs.readFileSync(built);
    const zipFile = path.join(outDir, path.basename(zipRel));
    const unchanged = fs.existsSync(zipFile) && fs.readFileSync(zipFile).equals(bytes);
    let aside = null;
    if (!unchanged) {
      if (fs.existsSync(zipFile)) aside = moveAside(zipFile);
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(zipFile, bytes);
    }
    return { zipFile, bytes: bytes.length, names: listZip(zipFile), unchanged, aside };
  } finally {
    if (fs.realpathSync(stage).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(stage, { recursive: true, force: true });   // our own mkdtemp folder
  }
}

const writeItchZip = ({ root, plan, outDir, moveAside }) => writeZipEntries({ root, entries: plan.entries, zipRel: plan.zipRel, outDir, moveAside });
