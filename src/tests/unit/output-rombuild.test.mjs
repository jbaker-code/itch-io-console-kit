// M5 (build and release own only what the kit made) and M12 (romBuild, an out-of-folder rom): tests on the Fixture Pocket kit.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { configFor } from '../../build/config.mjs';
import { copyFixtureKit } from '../lib/fixture-kit.mjs';
import { planSteps, runBuildAll } from '../../build/build-all.mjs';
import { ownOutputs } from '../../build/output-set.mjs';
import { planSnapshot, writeSnapshot } from '../../build/release.mjs';
import { isRomPath, resolveRomSource, runRomBuild, RomSourceError } from '../../build/rom-source.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const project = await copyFixtureKit();
const kit = project.kit;
const ROOT = project.dir;
const CLI = path.join(ROOT, 'bin/fixture-itch');
after(() => project.cleanup());
const BASE = path.join(scratchRoot(SDK_ROOT), 'kit-polish-04');
const { config } = configFor(kit).loadConfig(path.join(ROOT, 'example'), { harnessRoot: ROOT });

function fake() {
  fs.mkdirSync(BASE, { recursive: true });
  const dir = fs.mkdtempSync(path.join(BASE, `t-${process.pid}-`));
  // build folders land in the shared scratch root (<tmpdir>/<project folder>/builds/), so a stamp carries the fake root's own name
  const name = path.basename(dir);
  return { root: dir, stamp: (tag) => `${name}-${tag}`, done: () => { if (dir.startsWith(BASE + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); } };
}
const write = (root, rel, data = 'x') => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); return f; };
const D = 'itch-io-kit/dist';

// ---- M5: build all lists only what the build made

test('build all: an unrelated file in dist/ is not in record.outputs; the build\'s own files are (default structural filter)', () => {
  const f = fake();
  try {
    const spawn = (step) => {
      if (step.id === 'single') write(f.root, `${D}/single-file/g.html`, '<html>');
      if (step.id === 'electron') write(f.root, `${D}/electron/g-1.0.0-mac-arm64.zip`, 'zip!');
      write(f.root, `${D}/trailer.mp4`, 'junk');             // a stranger's files, at the root, in a known folder, in an unknown one
      write(f.root, `${D}/itch-io/prototype.rom`, 'junk');
      write(f.root, `${D}/extras/notes.txt`, 'junk');
      write(f.root, `${D}/electron/build/icon.png`, 'icon');
      return { status: 0 };
    };
    const { code, record } = runBuildAll({ root: f.root, command: 'x', os: 'mac', spawn, stamp: f.stamp('s'), out: () => {} });
    assert.equal(code, 0);
    assert.deepEqual(record.outputs.map((o) => o.file), [`${D}/electron/g-1.0.0-mac-arm64.zip`, `${D}/single-file/g.html`]);
  } finally { f.done(); }
});

test('build all: with an isOwn predicate (the router passes this game\'s names) another game\'s zip is not listed either', () => {
  const f = fake();
  try {
    const { isOwn } = ownOutputs({ root: f.root, config, kit, dist: path.join(f.root, D) });
    const spawn = () => {
      write(f.root, `${D}/single-file/fixture-demo.html`); write(f.root, `${D}/single-file/night-lamp.html`);
      write(f.root, `${D}/itch-io/cover.png`); write(f.root, `${D}/itch-io/fixture-demo-html5.zip`); write(f.root, `${D}/itch-io/night-lamp-html5.zip`); write(f.root, `${D}/itch-io/trailer.png`);
      return { status: 0 };
    };
    const { record } = runBuildAll({ root: f.root, command: 'x', os: 'mac', spawn, stamp: f.stamp('s'), out: () => {}, isOwn });
    assert.deepEqual(record.outputs.map((o) => o.file.slice(D.length + 1)), ['itch-io/cover.png', 'itch-io/fixture-demo-html5.zip', 'single-file/fixture-demo.html']);
  } finally { f.done(); }
});

test('release: an unknown file in dist/ is ignored, not copied; the build\'s outputs and the page kit still go in; an `include` passthrough is copied', () => {
  const f = fake();
  try {
    for (const rel of ['single-file/fixture-demo.html', 'itch-io/fixture-demo-html5.zip', 'itch-io/cover.png', 'itch-io/itch-page.md', 'electron/fixture-demo-1.0.0-mac-arm64.zip',
      'trailer.mp4', 'proto/old.rom', 'itch-io/trailer.mp4', 'electron/build/icon.png', 'press/kit.zip']) write(f.root, `${D}/${rel}`);
    const plan = planSnapshot({ root: f.root, config, kit });
    assert.deepEqual(plan.files.map((x) => x.rel), ['electron/fixture-demo-1.0.0-mac-arm64.zip', 'itch-io/cover.png', 'itch-io/fixture-demo-html5.zip', 'itch-io/itch-page.md', 'single-file/fixture-demo.html']);
    assert.deepEqual(plan.ignored, ['press/kit.zip', 'proto/old.rom', 'trailer.mp4']);
    assert.deepEqual(plan.otherGames, ['itch-io/trailer.mp4']);
    const wanted = planSnapshot({ root: f.root, config, kit, include: ['trailer.mp4', './press/kit.zip', 'missing.txt'] });
    assert.ok(wanted.files.some((x) => x.rel === 'trailer.mp4') && wanted.files.some((x) => x.rel === 'press/kit.zip'));
    assert.deepEqual(wanted.ignored, ['proto/old.rom']);
    const r = writeSnapshot({ root: f.root, plan });
    assert.equal(fs.existsSync(path.join(r.dir, 'trailer.mp4')), false);
    assert.equal(fs.existsSync(path.join(r.dir, 'proto')), false);
    assert.equal(r.entries.length, 5);
  } finally { f.done(); }
});

// ---- M12: romBuild first, stops on failure

test('planSteps: romBuild set puts a rom-build step before icon; unset adds nothing', () => {
  const steps = planSteps({ os: 'mac', romBuild: 'make rom' });
  assert.deepEqual(steps.slice(0, 2).map((s) => s.id), ['rom-build', 'icon']);
  assert.equal(steps[0].shell, 'make rom');
  assert.equal(planSteps({ os: 'mac' })[0].id, 'icon');
});

test('runBuildAll: the romBuild runs first; a failing one stops the build non-zero and no later step runs', () => {
  const f = fake();
  try {
    const ran = [];
    const spawn = (step) => { ran.push(step.id); return { status: step.id === 'rom-build' ? 7 : 0 }; };
    const errs = [];
    const bad = runBuildAll({ root: f.root, command: 'x', os: 'mac', romBuild: 'compile-it', spawn, stamp: f.stamp('a'), out: () => {}, err: (s) => errs.push(s) });
    assert.equal(bad.code, 7);
    assert.deepEqual(ran, ['rom-build']);
    assert.deepEqual(bad.record.outputs, []);
    assert.match(errs.join('\n'), /rom build \(compile-it\) failed \(exit 7\)/);
    ran.length = 0;
    const good = runBuildAll({ root: f.root, command: 'x', os: 'mac', romBuild: 'compile-it', spawn: (s) => { ran.push(s.id); return { status: 0 }; }, stamp: f.stamp('b'), out: () => {} });
    assert.equal(good.code, 0);
    assert.deepEqual(ran.slice(0, 2), ['rom-build', 'icon']);
    assert.equal(good.record.steps[1].command, 'compile-it');
  } finally { f.done(); }
});

test('runRomBuild: null or blank runs nothing; a command is run with the cwd and its status returned', () => {
  const calls = [];
  assert.deepEqual(runRomBuild({ command: null, cwd: '/p', spawn: () => assert.fail('ran') }), { ran: false, status: 0 });
  assert.deepEqual(runRomBuild({ command: '  ', cwd: '/p', spawn: () => assert.fail('ran') }), { ran: false, status: 0 });
  assert.deepEqual(runRomBuild({ command: 'go', cwd: '/p', spawn: (c, d) => { calls.push([c, d]); return { status: 3 }; } }), { ran: true, status: 3 });
  assert.deepEqual(calls, [['go', '/p']]);
});

test('build all CLI: a failing romBuild in itch-io-kit.cfg exits non-zero with its status before the doctor, and builds nothing', () => {
  const f = fake();
  try {
    write(f.root, 'itch-io-kit.cfg', JSON.stringify({ romBuild: 'exit 3' }));
    const r = spawnSync(process.execPath, [CLI, '--project', f.root, 'build', 'all'], { encoding: 'utf8', cwd: ROOT });
    assert.equal(r.status, 3, r.stdout + r.stderr);
    assert.match(r.stderr, /romBuild failed \(exit 3\)/);
    assert.equal(fs.existsSync(path.join(f.root, 'tmp')), false, 'a build that did not start leaves nothing in the project');
    assert.equal(fs.existsSync(path.join(f.root, D)), false);
  } finally { f.done(); }
});

// ---- M12: rom as an out-of-folder path

test('isRomPath: a "/" or ".." is a path, a bare name or null is not', () => {
  assert.deepEqual(['a.fix', '../a.fix', 'out/a.fix', '/abs/a.fix', 'a\\b.fix', '..'].map(isRomPath), [false, true, true, true, true, true]);
  assert.equal(isRomPath(null), false);
});

test('resolveRomSource: a path outside the game folder is copied into paths.game and a bare name comes back', () => {
  const f = fake();
  try {
    const paths = { game: path.join(f.root, 'itch-io-kit/game') };
    write(f.root, 'build/out/mygame.fix', 'ROMDATA');
    const r = resolveRomSource({ config: { rom: 'build/out/mygame.fix' }, paths, projectRoot: f.root });
    assert.equal(r.rom, 'mygame.fix');
    assert.equal(r.copied, true);
    assert.equal(fs.readFileSync(path.join(paths.game, 'mygame.fix'), 'utf8'), 'ROMDATA');
    const again = resolveRomSource({ config: { rom: 'build/out/mygame.fix' }, paths, projectRoot: f.root });
    assert.deepEqual([again.rom, again.copied], ['mygame.fix', false], 'an identical file is left alone');
    write(f.root, 'build/out/mygame.fix', 'NEWER');
    assert.equal(resolveRomSource({ config: { rom: 'build/out/mygame.fix' }, paths, projectRoot: f.root }).copied, true);
    assert.equal(fs.readFileSync(path.join(paths.game, 'mygame.fix'), 'utf8'), 'NEWER');
    assert.ok(fs.existsSync(path.join(f.root, 'tmp/safe-to-delete/rom-source')), 'the older ROM moved aside, not deleted');
    write(f.root, 'up/sib.fix', 'S');
    assert.equal(resolveRomSource({ config: { rom: '../' + path.basename(f.root) + '/up/sib.fix' }, paths, projectRoot: f.root }).rom, 'sib.fix', 'a ".." path');
  } finally { f.done(); }
});

test('resolveRomSource: a bare filename or null is unchanged and copies nothing; a missing source throws naming it', () => {
  const f = fake();
  try {
    const paths = { game: path.join(f.root, 'game') };
    assert.deepEqual(resolveRomSource({ config: { rom: 'a.fix' }, paths, projectRoot: f.root }), { rom: 'a.fix', copied: false, source: null, dest: null });
    assert.equal(resolveRomSource({ config: { rom: null }, paths, projectRoot: f.root }).rom, null);
    assert.equal(fs.existsSync(paths.game), false);
    assert.throws(() => resolveRomSource({ config: { rom: 'nope/x.fix' }, paths, projectRoot: f.root }), (e) => e instanceof RomSourceError && /nope\/x\.fix/.test(e.message));
  } finally { f.done(); }
});
