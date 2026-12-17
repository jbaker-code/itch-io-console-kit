/**
 * stranger-env.test.mjs — src/tests/stranger/lib/stranger-env.mjs: the pure parts of strangerEnv (the packed package.json), without running npm.
 * Run: node --test src/tests/unit/stranger-env.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { strangerEnv, kitPackageJson } from '../stranger/lib/stranger-env.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { scratchDir, scratchRoot } from '../../build/scratch-root.mjs';

const TMP = fs.realpathSync(os.tmpdir());
const BASE = scratchDir(SDK_ROOT, 'stranger-env-test');

test('kitPackageJson keeps the kit\'s name, version and bin, points the SDK dependency at the tarball and takes files from filesList when given', () => {
  const dir = fs.mkdtempSync(path.join(BASE, 'pkg-'));
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'some-kit', version: '2.3.4', bin: { 'some-itch': 'bin/some-itch' }, files: ['bin', 'src'], dependencies: { '@jbaker-code/itch-io-console-kit': 'git+https://example.invalid/x.git', other: '1.0.0' } }));
    const own = kitPackageJson({ kitDir: dir, sdkTgz: '/p/sdk.tgz' });
    assert.equal(own.name, 'some-kit');
    assert.equal(own.version, '2.3.4');
    assert.deepEqual(own.bin, { 'some-itch': 'bin/some-itch' });
    assert.deepEqual(own.files, ['bin', 'src'], 'files default to the kit\'s own');
    assert.equal(own.dependencies['@jbaker-code/itch-io-console-kit'], 'file:/p/sdk.tgz');
    assert.equal(own.dependencies.other, '1.0.0');
    assert.deepEqual(kitPackageJson({ kitDir: dir, sdkTgz: '/p/sdk.tgz', filesList: ['src'] }).files, ['src']);
    assert.equal(kitPackageJson({ kitDir: dir, sdkTgz: '/p/sdk.tgz', packageJson: { name: 'x' } }).name, 'x', 'packageJson replaces the kit\'s own');
  } finally { if (dir.startsWith(TMP + path.sep)) fs.rmSync(dir, { recursive: true, force: true }); }
});

test('strangerEnv returns the helper set and names its scratch after projectRoot', () => {
  const kitRoot = fs.mkdtempSync(path.join(BASE, 'kit-'));
  try {
    const env = strangerEnv({ kitDir: '/nonexistent', command: 'x-itch', projectRoot: kitRoot });
    assert.deepEqual(Object.keys(env).sort(), ['cli', 'installKit', 'makeRun', 'moveAsideRun', 'packKit', 'packSdk']);
    const run = env.makeRun();
    assert.ok(run.base.startsWith(path.join(scratchRoot(kitRoot), 'stranger', 'run-')), run.base);
  } finally { if (kitRoot.startsWith(TMP + path.sep)) fs.rmSync(kitRoot, { recursive: true, force: true }); }
});

test('CHANGELOG.md ships: it is in package.json files and exists', () => {
  const root = path.resolve(import.meta.dirname, '../../..');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.ok(pkg.files.includes('CHANGELOG.md'));
  assert.ok(fs.existsSync(path.join(root, 'CHANGELOG.md')));
});

test('packKit copies the kit without node_modules, dist and itch-io-kit, points the SDK dependency at the tarball and keeps name, bin and version (npm pack is stubbed out)', async () => {
  const kitDir = fs.mkdtempSync(path.join(BASE, 'realkit-'));
  const projectRoot = fs.mkdtempSync(path.join(BASE, 'proj-'));
  try {
    const pkg = { name: 'real-kit', version: '9.8.7', bin: { 'real-itch': 'bin/real-itch' }, files: ['src'], dependencies: { '@jbaker-code/itch-io-console-kit': 'git+https://example.invalid/x.git' } };
    fs.writeFileSync(path.join(kitDir, 'package.json'), JSON.stringify(pkg));
    for (const d of ['src', 'node_modules/dep', 'dist', 'itch-io-kit/game', 'tmp', 'sub/node_modules']) fs.mkdirSync(path.join(kitDir, d), { recursive: true });
    for (const f of ['src/a.mjs', 'node_modules/dep/x.js', 'dist/o.zip', 'itch-io-kit/game/g.fix', 'tmp/t', 'sub/node_modules/keep.txt']) fs.writeFileSync(path.join(kitDir, f), 'x');
    const env = strangerEnv({ kitDir, command: 'real-itch', projectRoot });
    const run = env.makeRun();
    // npm pack is the one external step: put a fake `npm` first on PATH that records the folder it was asked to pack
    const bin = fs.mkdtempSync(path.join(BASE, 'bin-'));
    fs.writeFileSync(path.join(bin, 'npm'), '#!/bin/sh\necho packed.tgz\n', { mode: 0o755 });
    const oldPath = process.env.PATH;
    process.env.PATH = `${bin}${path.delimiter}${oldPath}`;
    let tgz;
    try { tgz = env.packKit(run, '/p/sdk.tgz'); } finally { process.env.PATH = oldPath; }
    assert.equal(tgz, path.join(run.packs, 'packed.tgz'));
    const has = (p) => fs.existsSync(path.join(run.kitSrc, p));
    assert.ok(has('src/a.mjs'), 'the kit\'s sources are copied');
    for (const gone of ['node_modules', 'dist', 'itch-io-kit', 'tmp']) assert.ok(!has(gone), `top-level ${gone} is not copied`);
    assert.ok(has('sub/node_modules/keep.txt'), 'only the TOP-level folders are skipped');
    const out = JSON.parse(fs.readFileSync(path.join(run.kitSrc, 'package.json'), 'utf8'));
    assert.equal(out.name, 'real-kit');
    assert.equal(out.version, '9.8.7');
    assert.deepEqual(out.bin, { 'real-itch': 'bin/real-itch' });
    assert.equal(out.dependencies['@jbaker-code/itch-io-console-kit'], 'file:/p/sdk.tgz');
    assert.ok(run.base.startsWith(scratchRoot(projectRoot)), 'scratch is named after projectRoot');
  } finally {
    if (kitDir.startsWith(TMP + path.sep)) fs.rmSync(kitDir, { recursive: true, force: true });
    if (projectRoot.startsWith(TMP + path.sep)) fs.rmSync(projectRoot, { recursive: true, force: true });
  }
});
