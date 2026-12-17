// build-all.mjs on a FAKE project root under os.tmpdir()/itch-io-console-kit/t3-04/ with a fake spawn: no real build runs here.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { planSteps, itchVerbs, hostOs, listOutputs, runBuildAll, formatSize } from '../../build/build-all.mjs';
import { copyFixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const FIX = path.join(FIXTURE_DIR, '..');
const copy = await copyFixtureKit();
const CMD = 'fixture-itch';
const BASE = path.join(scratchRoot(SDK_ROOT), 't3-04');
after(() => copy.cleanup());
function fake() {
  fs.mkdirSync(BASE, { recursive: true });
  const dir = fs.mkdtempSync(path.join(BASE, `build-all-${process.pid}-`));
  // build folders land in the shared scratch root (<tmpdir>/<project folder>/builds/), so each fake root gets its own stamp: its folder name
  return { root: dir, stamp: path.basename(dir), done: () => { if (dir.startsWith(BASE + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); } };
}
const write = (root, rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };

test('planSteps: icon, single, itch zip, images, listing, rom zip, electron, in that order, each through its verb', () => {
  const steps = planSteps({ game: 'g', os: 'mac', command: CMD });
  assert.deepEqual(steps.map((s) => s.args.slice(0, 2).join(' ')), ['build icon', 'build single', 'itch zip', 'itch images', 'itch listing', 'build rom', 'electron build']);
  assert.deepEqual(steps.at(-1).args, ['electron', 'build', '--os', 'mac', '--game', 'g']);
  assert.ok(steps.every((s) => s.args.includes('--game')));
  assert.deepEqual(planSteps({ os: 'all' }).at(-1).args, ['electron', 'build']);
  assert.deepEqual(planSteps({ os: 'win' }).at(-1).args, ['electron', 'build', '--os', 'win']);
  assert.throws(() => planSteps({ os: 'linux' }), /mac, win or all/);
  assert.equal(hostOs('darwin'), 'mac');
  assert.equal(hostOs('win32'), 'win');
});

test('runBuildAll: runs every step in order, writes build.log and build.json under the scratch root (os.tmpdir()), lists every output', () => {
  const f = fake();
  try {
    const seen = [];
    const lines = [];
    const spawn = (step, fd) => {
      seen.push(step.args.join(' '));
      fs.writeSync(fd, `output of ${step.id}\n`);
      if (step.id === 'single') write(f.root, 'itch-io-kit/dist/single-file/g.html', '<html>');
      if (step.id === 'electron') fs.writeSync(fd, 'run folder /tmp/itch-io-console-kit/electron/run-X-1-abc123\n');
      if (step.id === 'electron') write(f.root, 'itch-io-kit/dist/electron/g-1.0.0-mac-arm64.zip', 'zip!');
      return { status: 0 };
    };
    const { code, record, buildDir } = runBuildAll({ root: f.root, command: CMD, game: 'example', os: 'mac', doctorText: 'doctor said ok', spawn, stamp: f.stamp, out: (s) => lines.push(s) });
    assert.equal(code, 0);
    assert.deepEqual(seen.map((a) => a.split(' ').slice(0, 2).join(' ')), ['build icon', 'build single', 'itch zip', 'itch images', 'itch listing', 'build rom', 'electron build']);
    assert.equal(buildDir, path.join(scratchRoot(f.root), 'builds', `build-${f.stamp}`));
    assert.equal(fs.existsSync(path.join(f.root, 'tmp')), false, 'nothing under the project tmp/');
    const json = JSON.parse(fs.readFileSync(path.join(buildDir, 'build.json'), 'utf8'));
    assert.equal(json.ok, true);
    assert.equal(json.electronRunFolder, '/tmp/itch-io-console-kit/electron/run-X-1-abc123', 'build.json points at the electron scratch folder like build.log does');
    assert.deepEqual(json.steps.map((s) => s.id), ['doctor', 'icon', 'single', 'itch-zip', 'itch-images', 'itch-listing', 'rom-zip', 'electron']);
    assert.deepEqual(json.outputs, [{ file: 'itch-io-kit/dist/electron/g-1.0.0-mac-arm64.zip', bytes: 4 }, { file: 'itch-io-kit/dist/single-file/g.html', bytes: 6 }]);
    assert.deepEqual(record.outputs, json.outputs);
    const log = fs.readFileSync(path.join(buildDir, 'build.log'), 'utf8');
    assert.match(log, /doctor said ok[\s\S]*output of icon[\s\S]*output of single[\s\S]*output of electron/);
    assert.equal(lines.filter((l) => /^\[\d\/8\]/.test(l) && /ok/.test(l)).length, 8, 'one ok line per stage, the doctor included');
    assert.ok(lines.some((l) => l.includes('itch-io-kit/dist/single-file/g.html  6 bytes')), 'ends with every output path and size');
    assert.ok(lines.at(-1).includes(path.join(scratchRoot(f.root), 'builds', `build-${f.stamp}`)), 'the last line names the log folder in full');
  } finally { f.done(); }
});

test('runBuildAll: stops at the first failing stage, names it, prints the log tail, builds nothing after it', () => {
  const f = fake();
  try {
    const seen = [];
    const errs = [];
    const spawn = (step, fd) => { seen.push(step.id); fs.writeSync(fd, `line from ${step.id}\n`); return { status: step.id === 'itch-zip' ? 7 : 0 }; };
    const { code, buildDir } = runBuildAll({ root: f.root, command: CMD, os: 'mac', spawn, stamp: f.stamp, out: () => {}, err: (s) => errs.push(s) });
    assert.equal(code, 7);
    assert.deepEqual(seen, ['icon', 'single', 'itch-zip']);
    assert.match(errs.join('\n'), /itch zip failed \(exit 7\)[\s\S]*line from itch-zip/);
    const json = JSON.parse(fs.readFileSync(path.join(buildDir, 'build.json'), 'utf8'));
    assert.equal(json.ok, false);
    assert.equal(json.steps.at(-1).status, 7);
  } finally { f.done(); }
});

test('runBuildAll: with too little free disk nothing is built and no folder is made', () => {
  const f = fake();
  try {
    let ran = 0;
    const errs = [];
    const r = runBuildAll({ root: f.root, command: CMD, os: 'mac', spawn: () => { ran++; return { status: 0 }; }, freeBytes: () => 1024 ** 3, minFree: 3 * 1024 ** 3, out: () => {}, err: (s) => errs.push(s) });
    assert.equal(r.code, 1);
    assert.equal(ran, 0);
    assert.match(errs[0], /only 1\.0 GB|only 1024\.0 MB free, want 3072\.0 MB/);
    assert.equal(fs.existsSync(path.join(f.root, 'tmp')), false);
  } finally { f.done(); }
});

test('listOutputs: nested files sorted with sizes, dot files skipped, a missing folder is empty', () => {
  const f = fake();
  try {
    write(f.root, 'itch-io-kit/dist/b/x.txt', '12'); write(f.root, 'itch-io-kit/dist/a.txt', '1'); write(f.root, 'itch-io-kit/dist/.DS_Store', 'x');
    assert.deepEqual(listOutputs(path.join(f.root, 'itch-io-kit/dist')), [{ file: 'a.txt', bytes: 1 }, { file: 'b/x.txt', bytes: 2 }]);
    assert.deepEqual(listOutputs(path.join(f.root, 'nope')), []);
    assert.equal(formatSize(1536), '1.5 KB');
  } finally { f.done(); }
});

test('the CLI: --os needs mac, win or all; a doctor error builds nothing and writes no build folder', () => {
  const cli = path.join(copy.dir, 'bin/fixture-itch');
  const bad = spawnSync(process.execPath, [cli, 'build', 'all', '--os', 'linux'], { encoding: 'utf8', cwd: copy.dir });
  assert.equal(bad.status, 2);
  assert.equal(spawnSync(process.execPath, [cli, 'build', 'all', '--bogus'], { encoding: 'utf8', cwd: copy.dir }).status, 2);
  const builds = path.join(scratchRoot(copy.dir), 'builds');
  const before = fs.existsSync(builds) ? fs.readdirSync(builds).length : 0;
  const r = spawnSync(process.execPath, [cli, 'build', 'all', '--game', path.join(FIX, 'no-rom')], { encoding: 'utf8', cwd: copy.dir });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /the doctor found errors, nothing was built/);
  const afterCount = fs.existsSync(builds) ? fs.readdirSync(builds).length : 0;
  assert.equal(afterCount, before);
});

test('planSteps: a game with no itch-listing.md gets a skip on the listing step and on no other step', () => {
  const steps = planSteps({ game: 'g', os: 'mac', hasListing: false, command: CMD });
  assert.deepEqual(steps.filter((s) => s.skip).map((s) => s.id), ['itch-listing']);
  assert.match(steps.find((s) => s.id === 'itch-listing').skip, /no itch-listing\.md.*fixture-itch itch listing --init/);
  assert.equal(planSteps({ game: 'g', os: 'mac' }).some((s) => s.skip), false, 'with a listing nothing is skipped');
});

test('runBuildAll: a skipped listing step is not run, is said so, and the electron step still runs and the build succeeds', () => {
  const f = fake();
  try {
    const seen = [];
    const lines = [];
    const spawn = (step, fd) => { seen.push(step.id); fs.writeSync(fd, `output of ${step.id}\n`); return { status: step.id === 'itch-listing' ? 1 : 0 }; };
    const { code, record, buildDir } = runBuildAll({ root: f.root, command: CMD, os: 'mac', hasListing: false, spawn, stamp: f.stamp, out: (s) => lines.push(s) });
    assert.equal(code, 0);
    assert.deepEqual(seen, ['icon', 'single', 'itch-zip', 'itch-images', 'rom-zip', 'electron']);
    assert.ok(lines.some((l) => /^\[6\/8\] itch listing: skipped \(no itch-listing\.md/.test(l)), lines.join('\n'));
    assert.match(record.steps.find((s) => s.id === 'itch-listing').skipped, /itch listing --init/);
    assert.match(fs.readFileSync(path.join(buildDir, 'build.log'), 'utf8'), /skipped: no itch-listing\.md/);
  } finally { f.done(); }
});

test('itchVerbs (what `build itch` runs): zip, images, listing in order, the listing skipped with the reason when the game has no itch-listing.md', () => {
  assert.deepEqual(itchVerbs(), [{ verb: 'zip' }, { verb: 'images' }, { verb: 'listing' }]);
  const none = itchVerbs({ hasListing: false, command: CMD });
  assert.deepEqual(none.map((s) => s.verb), ['zip', 'images', 'listing']);
  assert.match(none[2].skip, /no itch-listing\.md.*itch listing --init/);
  assert.equal(none[0].skip, undefined);
});

test('the CLI: build itch with a bad option exits 2 naming the option, and runs none of its verbs', () => {
  const r = spawnSync(process.execPath, [path.join(copy.dir, 'bin/fixture-itch'), 'build', 'itch', '--bogus'], { encoding: 'utf8', cwd: copy.dir });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown option --bogus/);
  assert.doesNotMatch(r.stdout, /== fixture-itch itch/);
});
