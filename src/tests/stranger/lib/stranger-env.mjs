/**
 * stranger-env.mjs — helpers for the stranger suite (stranger.test.mjs): the disk gate, the pack and install of the fixture kit
 * into an empty project, a command runner, a folder snapshot and a search that reads inside zips.
 *
 *   freeBytes()                        → bytes free on the data volume (df -k)
 *   diskGate({ min })                  → free bytes; throws when under min (default 3 GB: CLAUDE.md "stop under 3 GB")
 *   makeRun()                          → { base, packs, kitSrc, project, id }: a fresh run folder under scratchDir(SDK_ROOT, 'stranger', id)
 *   packSdk(run) / packKit(run, sdkTgz)→ the tarball path (npm pack into run.packs; the kit copy gets a package.json that depends on the SDK tarball)
 *   installKit(run, kitTgz)            → npm install of the kit tarball into run.project, then the optional packagers linked in
 *   cli(run, args, { cwd, env })       → { status, out } running the installed kit bin
 *   snapshot(dir, { skip })            → Map of relative path → sha256 (folders as 'dir'), the shape a "nothing changed" check compares
 *   walkFiles(dir)                     → relative paths of every file under dir
 *   zipEntries(zip) / zipRead(zip, entry) → entry names and bytes through the system unzip
 *   moveAsideRun(run)                  → moves the run folder to <scratch>/stranger/safe-to-delete/<id> (never deletes)
 *
 * Writes only under scratchDir(SDK_ROOT, 'stranger', ...) = <real tmpdir>/itch-io-console-kit/stranger/. Never the repo, never node_modules of the repo.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { SDK_ROOT } from '../../../kit/sdk-paths.mjs';
import { scratchDir } from '../../../build/scratch-root.mjs';
import { FIXTURE_DIR } from '../../lib/fixture-kit.mjs';

export { freeBytes, diskGate, makeRun, packSdk, packKit, installKit, cli, sh, snapshot, walkFiles, zipEntries, zipRead, moveAsideRun, MIN_FREE_BYTES, WARN_FREE_BYTES };

const MIN_FREE_BYTES = 3 * 1024 ** 3;
const WARN_FREE_BYTES = 5 * 1024 ** 3;
const VOLUME = '/System/Volumes/Data';

function freeBytes() {
  const r = spawnSync('df', ['-k', fs.existsSync(VOLUME) ? VOLUME : '/'], { encoding: 'utf8' });
  const cols = r.stdout.trim().split('\n').pop().split(/\s+/);
  return Number(cols[3]) * 1024;
}

function diskGate({ min = MIN_FREE_BYTES } = {}) {
  const free = freeBytes();
  if (free < min) throw new Error(`only ${(free / 1024 ** 3).toFixed(1)} GB free on ${VOLUME}: the stranger suite needs ${(min / 1024 ** 3).toFixed(0)} GB, stopping (CLAUDE.md)`);
  return free;
}

function makeRun() {
  const id = `run-${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
  const base = scratchDir(SDK_ROOT, 'stranger', id);
  const run = { id, base, packs: path.join(base, 'packs'), kitSrc: path.join(base, 'kit-src'), project: path.join(base, 'project') };
  for (const d of [run.packs, run.project]) fs.mkdirSync(d, { recursive: true });
  return run;
}

function sh(cmd, args, { cwd, env = {}, timeout = 600000 } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', env: { ...process.env, ...env }, timeout, maxBuffer: 64 * 1024 * 1024 });
  return { status: r.status, out: `${r.stdout ?? ''}${r.stderr ?? ''}`, error: r.error };
}

function npmPack(dir, dest) {
  const r = sh('npm', ['pack', '--pack-destination', dest, '--silent', '--ignore-scripts'], { cwd: dir });
  if (r.status !== 0) throw new Error(`npm pack failed in ${dir}:\n${r.out}`);
  return path.join(dest, r.out.trim().split('\n').pop());
}

function packSdk(run) { return npmPack(SDK_ROOT, run.packs); }

function packKit(run, sdkTgz) {
  fs.cpSync(FIXTURE_DIR, run.kitSrc, { recursive: true });
  const pkg = {
    name: 'itch-io-fixture-kit', version: '0.0.1', type: 'module', license: 'Apache-2.0',
    bin: { 'fixture-itch': 'bin/fixture-itch' },
    files: ['bin', 'src', 'example', 'LICENSE', 'NOTICE', 'make-rom.mjs'],
    dependencies: { '@jbaker-code/itch-io-console-kit': `file:${sdkTgz}` },
    engines: { node: '>=20.11' },
    // a real kit pins the packagers exactly in its own package.json (the Electron build reads them from there, E7); the pins are the SDK's own
    devDependencies: { ...JSON.parse(fs.readFileSync(path.join(SDK_ROOT, 'package.json'), 'utf8')).devDependencies },
  };
  fs.writeFileSync(path.join(run.kitSrc, 'package.json'), `${JSON.stringify(pkg, null, 2)}\n`);
  return npmPack(run.kitSrc, run.packs);
}

// the packagers are optional peers of the SDK and a stranger installs them (npm install electron ...); offline, the suite
// links the ones the SDK's own checkout already has, the way build-fixture-zips.mjs does
const PACKAGERS = ['electron', 'electron-builder', '@playwright', '@electron'];

function installKit(run, kitTgz) {
  fs.writeFileSync(path.join(run.project, 'package.json'), `${JSON.stringify({ name: 'stranger-project', version: '1.0.0', private: true, type: 'module' }, null, 2)}\n`);
  const r = sh('npm', ['install', '--offline', '--no-audit', '--no-fund', '--ignore-scripts', kitTgz], { cwd: run.project });
  if (r.status !== 0) throw new Error(`npm install of the kit tarball failed:\n${r.out}`);
  const nm = path.join(run.project, 'node_modules');
  for (const name of PACKAGERS) {
    const from = path.join(SDK_ROOT, 'node_modules', name);
    if (fs.existsSync(from) && !fs.existsSync(path.join(nm, name))) fs.symlinkSync(from, path.join(nm, name), 'dir');
  }
  return r.out;
}

// TMPDIR points inside the run folder, so the scratch the tools derive from the temp dir (the Electron run folders, the
// browser profile) lands in the run too and not next to it in <tmpdir>/itch-io-console-kit/
function cli(run, args, { cwd = run.project, env = {}, timeout } = {}) {
  const bin = path.join(run.project, 'node_modules/.bin/fixture-itch');
  const tmp = path.join(run.base, 'tmpdir');
  fs.mkdirSync(tmp, { recursive: true });
  return sh(process.execPath, [bin, ...args], { cwd, env: { TMPDIR: tmp, ...env }, timeout });
}

function walkFiles(dir) {
  const out = [];
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(p); else out.push(p);
    }
  };
  if (fs.existsSync(dir)) walk('');
  return out.sort();
}

function snapshot(dir, { skip = ['node_modules'] } = {}) {
  const snap = new Map();
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      if (skip.includes(e.name) && rel === '') continue;
      const p = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { snap.set(p, 'dir'); walk(p); }
      else snap.set(p, crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, p))).digest('hex'));
    }
  };
  if (fs.existsSync(dir)) walk('');
  return snap;
}

function zipEntries(zip) {
  const r = sh('unzip', ['-Z1', zip]);
  if (r.status !== 0) throw new Error(`unzip -Z1 ${zip}: ${r.out}`);
  return r.out.split('\n').filter((l) => l && !l.endsWith('/'));
}

function zipRead(zip, entry) {
  const r = spawnSync('unzip', ['-p', zip, entry], { maxBuffer: 1024 ** 3 });
  if (r.status !== 0) throw new Error(`unzip -p ${zip} ${entry} failed`);
  return r.stdout;
}

function moveAsideRun(run) {
  const bucket = scratchDir(SDK_ROOT, 'stranger', 'safe-to-delete');
  const to = path.join(bucket, run.id);
  fs.renameSync(run.base, to);
  return to;
}
