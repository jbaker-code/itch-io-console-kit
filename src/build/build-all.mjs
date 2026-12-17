/**
 * build-all.mjs — `build all`: every stage in order, each through its existing verb, with a build log.
 *
 * planSteps({ game, os, hasListing, command, romBuild }) → [{ id, label, args, skip?, shell? }]
 *   The stages after the doctor: a `rom-build` step first when romBuild (config.romBuild, a shell command; the step has `shell`, not `args`, and the
 *   caller's spawn runs it) is set, then icon, single, itch zip, itch images, itch listing, rom zip (`build rom`), electron build. A game with no
 *   itch-listing.md (hasListing false) gets `skip: <reason>` on the listing step: the doctor only warns about the missing
 *   file, so the build goes on without the itch page text and says so. `args` is what the
 *   CLI's dispatcher is given (`command` is the CLI's name, for the messages and the log). os: 'mac' | 'win' | 'all' (default: the host's); `all` adds the Windows
 *   zips, which are cross-built and not run; the electron step gets `--os mac|win` unless os is 'all'.
 * itchVerbs({ hasListing, command }) → [{ verb, skip? }]   the three steps of `build itch`, the same skip for the listing
 * hostOs(platform?) → 'mac' | 'win' ('linux' has no desktop build here and is refused by the caller)
 * listOutputs(distDir) → [{ file, bytes }]   every file under distDir, '/'-separated relative paths, sorted
 * runBuildAll({ root, command, game, os, doctorText, spawn, now, stamp, minFree, freeBytes, out, distDir }) → { code, record, buildDir }
 *   Checks the free disk (minFree bytes, default 3 GB; freeBytes() reports it), makes <scratch root>/builds/build-<stamp>/ (scratchDir(root, 'builds'): under os.tmpdir(), never in the project),
 *   runs each step through spawn(step, logFd) → { status } (its output goes to build.log, one step line is printed to
 *   `out`), stops at the first failure, then writes build.json: a small pointer (steps, seconds, every output path (relative to root, under distDir = paths.dist; only files the build itself makes: isOwn(rel) when given, else the known kinds in single-file/, itch-io/, rom/ and electron/ (not electron/build/), never an unknown file) and
 *   size, and the electron run folder's path, taken from the `run folder <path>` line the electron build prints, or null) that lives in
 *   the same scratch folder. Prints every output path and size at the end.
 *   Nothing here deletes anything: older outputs are moved aside by the verbs themselves (move-aside.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolvePaths, projectRelative } from './kit-config.mjs';
import { structuralOutput } from './output-set.mjs';
import { scratchDir } from './scratch-root.mjs';

export { planSteps, itchVerbs, hostOs, listOutputs, runBuildAll, formatSize, MIN_FREE_BYTES };

const listingSkip = (command) => `no itch-listing.md in the game folder, so no itch-page.md was written (${command} itch listing --init writes a first draft)`;
const MIN_FREE_BYTES = 3 * 1024 ** 3;   // CLAUDE.md: under 3 GB free, start nothing new

const hostOs = (platform = process.platform) => (platform === 'win32' ? 'win' : 'mac');

// `build itch`'s three verbs in order; the listing one carries `skip` when the game has no itch-listing.md
function itchVerbs({ hasListing = true, command } = {}) {
  return [{ verb: 'zip' }, { verb: 'images' }, { verb: 'listing', ...(hasListing ? {} : { skip: listingSkip(command) }) }];
}

function planSteps({ game = null, os = hostOs(), hasListing = true, command, romBuild = null } = {}) {
  if (!['mac', 'win', 'all'].includes(os)) throw new Error(`--os is mac, win or all, not ${os}`);
  const g = game ? ['--game', game] : [];
  const steps = [
    ...(romBuild ? [{ id: 'rom-build', label: `rom build (${romBuild})`, args: [], shell: romBuild }] : []),
    { id: 'icon', label: 'build icon', args: ['build', 'icon', ...g] },
    { id: 'single', label: 'build single', args: ['build', 'single', ...g] },
    { id: 'itch-zip', label: 'itch zip', args: ['itch', 'zip', ...g] },
    { id: 'itch-images', label: 'itch images', args: ['itch', 'images', ...g] },
    { id: 'itch-listing', label: 'itch listing', args: ['itch', 'listing', ...g], ...(hasListing ? {} : { skip: listingSkip(command) }) },
    { id: 'rom-zip', label: 'rom zip', args: ['build', 'rom', ...g] },
    { id: 'electron', label: `electron build${os === 'all' ? ' (mac and Windows)' : ` --os ${os}`}`, args: ['electron', 'build', ...(os === 'all' ? [] : ['--os', os]), ...g] },
  ];
  return steps;
}

const formatSize = (n) => (n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} bytes`);

function listOutputs(distDir) {
  const found = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(distDir, rel), { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) found.push({ file: p, bytes: fs.statSync(path.join(distDir, p)).size });
    }
  };
  if (fs.existsSync(distDir)) walk('');
  return found.sort((a, b) => (a.file < b.file ? -1 : 1));
}

const pad2 = (n) => String(n).padStart(2, '0');
const stampOf = (d) => `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
const tailOf = (file, n = 25) => fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).slice(-n).join('\n');

function runBuildAll({
  root, command, game = null, os = hostOs(), hasListing = true, doctorText = '', spawn, now = () => new Date(), stamp = null,
  minFree = MIN_FREE_BYTES, freeBytes = null, out = () => {}, err = () => {}, distDir = null, romBuild = null, isOwn = structuralOutput,
}) {
  const dist = distDir ?? resolvePaths({ projectRoot: root }).dist;   // paths.dist; the router passes the resolved one
  const steps = planSteps({ game, os, hasListing, command, romBuild });
  if (freeBytes) {
    const free = freeBytes();
    if (free < minFree) {
      err(`only ${formatSize(free)} free, want ${formatSize(minFree)}: nothing was built`);
      return { code: 1, record: null, buildDir: null };
    }
  }
  const started = now();
  const buildDir = path.join(scratchDir(root, 'builds'), `build-${stamp ?? stampOf(started)}`);
  if (fs.existsSync(buildDir)) { err(`${buildDir} already exists`); return { code: 1, record: null, buildDir }; }
  fs.mkdirSync(buildDir, { recursive: true });
  const logFile = path.join(buildDir, 'build.log');
  fs.writeFileSync(logFile, `== doctor\n${doctorText}\n`);
  const total = steps.length + 1;
  out(`[1/${total}] doctor: ok, no errors`);
  const record = { version: 1, startedAt: started.toISOString(), finishedAt: null, wallSeconds: null, game: game ?? '(default folder)', os, ok: false, log: 'build.log', electronRunFolder: null, steps: [{ id: 'doctor', command: `${command} doctor`, status: 0, seconds: 0 }], outputs: [] };
  let failed = null;
  const fd = fs.openSync(logFile, 'a');
  try {
    for (const [i, step] of steps.entries()) {
      const t0 = Date.now();
      if (step.skip) {
        fs.writeSync(fd, `\n== ${command} ${step.args.join(' ')}\nskipped: ${step.skip}\n`);
        record.steps.push({ id: step.id, command: `${command} ${step.args.join(' ')}`, status: 0, seconds: 0, skipped: step.skip });
        out(`[${i + 2}/${total}] ${step.label}: skipped (${step.skip})`);
        continue;
      }
      const shown = step.shell ?? `${command} ${step.args.join(' ')}`;
      fs.writeSync(fd, `\n== ${shown}\n`);
      out(`[${i + 2}/${total}] ${step.label} ...`);
      const r = spawn(step, fd);
      const seconds = Math.round((Date.now() - t0) / 100) / 10;
      record.steps.push({ id: step.id, command: shown, status: r.status, seconds });
      if (r.status !== 0) { failed = { step, status: r.status }; out(`[${i + 2}/${total}] ${step.label}: FAILED (exit ${r.status}) after ${seconds}s`); break; }
      out(`[${i + 2}/${total}] ${step.label}: ok (${seconds}s)`);
    }
  } finally {
    fs.closeSync(fd);
  }
  const finished = now();
  record.finishedAt = finished.toISOString();
  record.wallSeconds = Math.round((finished - started) / 100) / 10;
  record.ok = failed === null;
  record.electronRunFolder = /^run folder (.+)$/m.exec(fs.readFileSync(logFile, 'utf8'))?.[1] ?? null;   // scratch under os.tmpdir(), gone after a good run
  const distRel = projectRelative(dist, root);
  record.outputs = listOutputs(dist).filter((o) => isOwn(o.file)).map((o) => ({ file: `${distRel}/${o.file}`, bytes: o.bytes }));
  fs.writeFileSync(path.join(buildDir, 'build.json'), `${JSON.stringify(record, null, 2)}\n`);
  if (failed) {
    err(`${command} build all: ${failed.step.label} failed (exit ${failed.status}); the last lines of its output:\n${tailOf(logFile)}\nfull log: ${logFile}`);
    return { code: failed.status || 1, record, buildDir };
  }
  out(`built in ${record.wallSeconds}s; outputs:`);
  for (const o of record.outputs) out(`  ${o.file}  ${formatSize(o.bytes)}`);
  if (os !== 'mac' && steps.some((s) => s.id === 'electron')) out('the Windows zips were cross-built on macOS and NOT run: try each on a real Windows machine before shipping.');
  out(`log and pointer: ${buildDir}${path.sep} (build.log, build.json)`);
  return { code: 0, record, buildDir };
}
