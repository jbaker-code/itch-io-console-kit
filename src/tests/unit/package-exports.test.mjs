/**
 * package-exports.test.mjs — the package gate (S9): a project that depends on this repo by `file:` path can import the boot
 * function, the adapter interface, the build library and the dispatcher factory through the `exports` map, by package name,
 * from a scratch folder under os.tmpdir(). Two shapes: `npm install file:<repo>` (npm 11 links it; observed), and the same
 * link made by hand when npm is unavailable. Also: every `exports` target exists, and the map has no `jsnes` or any
 * emulator among its (peer and dev) dependencies.
 * Run: node --test src/tests/unit/package-exports.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';

const PKG = JSON.parse(fs.readFileSync(path.join(SDK_ROOT, 'package.json'), 'utf8'));
const made = [];
after(() => { for (const d of made) if (d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(d, { recursive: true, force: true }); });

const PROBE = `
import { boot } from '@jbaker-code/itch-io-console-kit/shell/boot.mjs';
import { validateAdapter } from '@jbaker-code/itch-io-console-kit/emulator/adapter.mjs';
import { buildSingleFile } from '@jbaker-code/itch-io-console-kit/build/single-file.mjs';
import { createDispatcher } from '@jbaker-code/itch-io-console-kit/tools/dispatcher.mjs';
import * as root from '@jbaker-code/itch-io-console-kit';
import pkg from '@jbaker-code/itch-io-console-kit/package.json' with { type: 'json' };
const d = createDispatcher({ command: 'probe-itch', tagline: 'probe', kitFile: '/nope/kit.mjs' });
console.log(JSON.stringify({ boot: typeof boot, validateAdapter: typeof validateAdapter, buildSingleFile: typeof buildSingleFile, createDispatcher: typeof createDispatcher, helpStarts: d.help().startsWith('probe-itch — probe'), root: Object.keys(root).sort(), name: pkg.name }));
`;

function scratchProject() {
  const dir = path.join(scratchRoot(SDK_ROOT), 'package-exports', `p-${process.pid}-${made.length}`);
  fs.mkdirSync(dir, { recursive: true });
  made.push(dir);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe', version: '1.0.0', type: 'module', private: true }));
  fs.writeFileSync(path.join(dir, 'probe.mjs'), PROBE);
  return dir;
}
const probe = (dir) => {
  const r = spawnSync(process.execPath, ['probe.mjs'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};
const EXPECT_ROOT = ['ADAPTER_CONSTANTS', 'ADAPTER_METHODS', 'KitError', 'ROM_EXPORTS', 'SCHEMA_EXPORTS', 'SDK_NAME', 'SDK_REQUIRED_KEYS', 'SDK_ROOT', 'SUITE_TABLE', 'createDispatcher', 'defineKit', 'importAsar', 'importFromKit', 'loadKit', 'requireFromKit', 'resolveFromKit', 'sdkPath', 'sdkVersion', 'validateAdapter', 'verifyKit'];

test('a project linked to the repo by hand imports the four things through the exports map', () => {
  const dir = scratchProject();
  fs.mkdirSync(path.join(dir, 'node_modules/@jbaker-code'), { recursive: true });
  fs.symlinkSync(SDK_ROOT, path.join(dir, 'node_modules/@jbaker-code/itch-io-console-kit'), 'dir');
  const got = probe(dir);
  assert.deepEqual({ ...got, root: undefined }, { boot: 'function', validateAdapter: 'function', buildSingleFile: 'function', createDispatcher: 'function', helpStarts: true, root: undefined, name: '@jbaker-code/itch-io-console-kit' });
  assert.deepEqual(got.root, EXPECT_ROOT);
});

test('a kit imports the desktop app\'s window-state module through electron/* (its Electron test needs place and FRAME), and not main.js by a deep path', () => {
  const dir = scratchProject();
  fs.mkdirSync(path.join(dir, 'node_modules/@jbaker-code'), { recursive: true });
  fs.symlinkSync(SDK_ROOT, path.join(dir, 'node_modules/@jbaker-code/itch-io-console-kit'), 'dir');
  fs.writeFileSync(path.join(dir, 'ws.mjs'), "const m = await import('@jbaker-code/itch-io-console-kit/electron/window-state.js');\nconsole.log(JSON.stringify({ place: typeof m.place, FRAME: typeof m.FRAME }));\n");
  const r = spawnSync(process.execPath, ['ws.mjs'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), { place: 'function', FRAME: 'number' });
  fs.writeFileSync(path.join(dir, 'deep.mjs'), "await import('@jbaker-code/itch-io-console-kit/src/electron/window-state.js');\n");
  const bad = spawnSync(process.execPath, ['deep.mjs'], { cwd: dir, encoding: 'utf8' });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /ERR_PACKAGE_PATH_NOT_EXPORTED/);
});

test('`npm install file:<repo>` into a scratch project works the same (npm links a file: dependency)', { skip: spawnSync('npm', ['--version']).status !== 0 && 'npm is not available' }, () => {
  const dir = scratchProject();
  const r = spawnSync('npm', ['install', `file:${SDK_ROOT}`, '--no-audit', '--no-fund', '--offline'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(fs.lstatSync(path.join(dir, 'node_modules/@jbaker-code/itch-io-console-kit')).isSymbolicLink(), true, 'npm links a file: dependency');
  const got = probe(dir);
  assert.equal(got.boot, 'function');
  assert.equal(got.name, '@jbaker-code/itch-io-console-kit');
});

test('a subpath the exports map does not list is refused by Node, and a bare internal path is not importable', () => {
  const dir = scratchProject();
  fs.mkdirSync(path.join(dir, 'node_modules/@jbaker-code'), { recursive: true });
  fs.symlinkSync(SDK_ROOT, path.join(dir, 'node_modules/@jbaker-code/itch-io-console-kit'), 'dir');
  fs.writeFileSync(path.join(dir, 'bad.mjs'), "await import('@jbaker-code/itch-io-console-kit/src/index.mjs');\n");
  const r = spawnSync(process.execPath, ['bad.mjs'], { cwd: dir, encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /ERR_PACKAGE_PATH_NOT_EXPORTED/);
});

test('package.json: name, licence, type module, node floor, exports map targets exist, no runtime dependency, no emulator anywhere', () => {
  assert.equal(PKG.name, '@jbaker-code/itch-io-console-kit');
  assert.equal(PKG.license, 'Apache-2.0');
  assert.equal(PKG.type, 'module');
  assert.equal(PKG.engines.node, '>=20.11');
  assert.equal(PKG.dependencies, undefined, 'zero runtime dependencies');
  for (const [key, target] of Object.entries(PKG.exports)) {
    assert.equal(typeof target, 'string', `${key} is a plain string target (the inliner reads no conditions)`);
    if (!target.includes('*')) assert.ok(fs.existsSync(path.join(SDK_ROOT, target)), `${key} → ${target}`);
    else assert.ok(fs.existsSync(path.join(SDK_ROOT, path.dirname(target))), `${key} → ${target}`);
  }
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    assert.equal(Object.keys(PKG[field] ?? {}).filter((n) => /jsnes|binjgb|gambatte|emulator|wasm/i.test(n)).length, 0, `${field} names no emulator`);
  }
  assert.ok(!fs.readFileSync(path.join(SDK_ROOT, 'package-lock.json'), 'utf8').includes('jsnes'), 'the lockfile has no jsnes');
  assert.deepEqual(PKG.peerDependenciesMeta && Object.keys(PKG.peerDependenciesMeta).sort(), ['@playwright/test', 'electron', 'electron-builder']);
  for (const meta of Object.values(PKG.peerDependenciesMeta)) assert.equal(meta.optional, true);
});
