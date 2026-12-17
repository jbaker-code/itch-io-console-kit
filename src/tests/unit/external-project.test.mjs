/**
 * external-project.test.mjs — Three Roots (SDK_ROOT, kit.root, projectRoot): verifies a console kit installed
 * inside an external ROM repository's node_modules/ (or linked via node_modules/.bin/) reads kit code/assets from
 * kit.root, resolves hoisted dependencies from projectRoot, reads game/ and writes dist/ & tmp/ under projectRoot,
 * never falls back to the kit's example/, and never writes inside node_modules/.
 * Run: node --test src/tests/unit/external-project.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { loadKit } from '../../kit/load-kit.mjs';
import { resolveFromKit } from '../../kit/kit-require.mjs';
import { electronVersion } from '../../build/electron-package.mjs';
import { scratchDir, scratchRoot } from '../../build/scratch-root.mjs';
import { FIXTURE_DIR } from '../lib/fixture-kit.mjs';

const BASE = fs.mkdtempSync(path.join(scratchDir(SDK_ROOT, 'external-project'), 'run-'));
after(() => {
  if (fs.existsSync(BASE) && fs.realpathSync(BASE).startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(BASE, { recursive: true, force: true });
});

// Snapshot every file path under dir (sorted) to prove node_modules/ is never written to.
function treeOf(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const p = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...treeOf(dir, p));
    else out.push(p);
  }
  return out;
}

// Create an external ROM project with fixture-kit installed in node_modules/@jbaker-code/fixture-kit/
// and the SDK hoisted in node_modules/@jbaker-code/itch-io-console-kit/.
function makeExternalProject(name, { withRom = true, withGameDir = true, extraKitDeps = {}, extraKitDevDeps = {} } = {}) {
  const proj = path.join(BASE, name);
  const kitDir = path.join(proj, 'node_modules/@jbaker-code/fixture-kit');
  const sdkLink = path.join(proj, 'node_modules/@jbaker-code/itch-io-console-kit');
  const binDir = path.join(proj, 'node_modules/.bin');
  fs.mkdirSync(path.dirname(kitDir), { recursive: true });
  fs.cpSync(FIXTURE_DIR, kitDir, { recursive: true });
  fs.symlinkSync(SDK_ROOT, sdkLink, 'dir');

  // Give the installed kit realistic dependencies (hoisted in project) + a kit-only devDependency (NOT installed in user repo)
  const kitPkgFile = path.join(kitDir, 'package.json');
  const kitPkg = JSON.parse(fs.readFileSync(kitPkgFile, 'utf8'));
  kitPkg.name = '@jbaker-code/fixture-kit';
  kitPkg.dependencies = { '@jbaker-code/itch-io-console-kit': '0.1.0', 'hoisted-tool': '1.0.0', ...extraKitDeps };
  kitPkg.devDependencies = { 'kit-only-dev-dep': '9.9.9', ...extraKitDevDeps };
  fs.writeFileSync(kitPkgFile, `${JSON.stringify(kitPkg, null, 2)}\n`);

  // Hoist `hoisted-tool` in project's node_modules (NOT inside fixture-kit/node_modules)
  const hoisted = path.join(proj, 'node_modules/hoisted-tool');
  fs.mkdirSync(hoisted, { recursive: true });
  fs.writeFileSync(path.join(hoisted, 'package.json'), JSON.stringify({ name: 'hoisted-tool', version: '1.0.0', main: 'index.cjs' }));
  fs.writeFileSync(path.join(hoisted, 'index.cjs'), 'module.exports = { ok: true };\n');

  // Create node_modules/.bin/fixture-itch symlink like npm install does
  fs.mkdirSync(binDir, { recursive: true });
  const bin = path.join(binDir, 'fixture-itch');
  fs.symlinkSync(path.join('..', '@jbaker-code', 'fixture-kit', 'bin', 'fixture-itch'), bin);

  // User project package.json
  fs.writeFileSync(path.join(proj, 'package.json'), `${JSON.stringify({ name, version: '1.0.0', private: true }, null, 2)}\n`);

  if (withGameDir) {
    fs.mkdirSync(path.join(proj, 'game'), { recursive: true });
    if (withRom) fs.copyFileSync(path.join(FIXTURE_DIR, 'example/game.fix'), path.join(proj, 'game/game.fix'));
  }

  const run = (args, opts = {}) => spawnSync(process.execPath, [bin, ...args], { cwd: proj, encoding: 'utf8', ...opts });
  return { proj, kitDir, bin, run };
}

test('external ROM project: doctor, config, build single, build check, itch zip and rom check run under projectRoot and never touch node_modules', () => {
  const { proj, kitDir, run } = makeExternalProject('my-homebrew-game');
  const kitTreeBefore = treeOf(kitDir);

  // 1. doctor passes on my-homebrew-game/game/ (hoisted dependency found; kit-only devDependency ignored)
  const doc = run(['doctor', '--json']);
  assert.equal(doc.status, 0, doc.stdout + doc.stderr);
  const docJson = JSON.parse(doc.stdout);
  assert.equal(docJson.summary.error, 0, doc.stdout);
  assert.equal(fs.realpathSync(docJson.game.dir), fs.realpathSync(path.join(proj, 'game')));
  assert.equal(docJson.game.source, 'game');
  assert.equal(docJson.results.find((r) => r.id === 'dev-deps').status, 'ok');

  // 2. config init / set / get writes to my-homebrew-game/itch-io-kit.cfg (never inside node_modules/)
  const init = run(['config', 'init']);
  assert.equal(init.status, 0, init.stdout + init.stderr);
  assert.ok(fs.existsSync(path.join(proj, 'itch-io-kit.cfg')));
  assert.equal(fs.existsSync(path.join(kitDir, 'itch-io-kit.cfg')), false);

  const set = run(['config', 'set', 'title=My Homebrew', 'slug=my-homebrew']);
  assert.equal(set.status, 0, set.stdout + set.stderr);
  const get = run(['config', 'get', 'title']);
  assert.equal(get.status, 0, get.stderr);
  assert.equal(get.stdout, 'My Homebrew\n');

  // 3. build single writes dist/single-file/my-homebrew.html in projectRoot with banner referencing game/
  const single = run(['build', 'single']);
  assert.equal(single.status, 0, single.stdout + single.stderr);
  const htmlFile = path.join(proj, 'itch-io-kit/dist/single-file/my-homebrew.html');
  assert.ok(fs.existsSync(htmlFile), 'single file written under projectRoot');
  assert.match(fs.readFileSync(htmlFile, 'utf8'), /<!-- GENERATED by console-kit build single from game\/ \(my-homebrew /);

  // 4. build check verifies freshness under projectRoot
  const chk = run(['build', 'check']);
  assert.equal(chk.status, 0, chk.stdout + chk.stderr);
  assert.match(chk.stdout, /^fresh\s+itch-io-kit\/dist\/single-file\/my-homebrew\.html:/m);

  // 5. itch zip packs the single file from projectRoot + kit notices from kit.root into projectRoot/dist/itch-io/
  const zip = run(['itch', 'zip']);
  assert.equal(zip.status, 0, zip.stdout + zip.stderr);
  assert.ok(fs.existsSync(path.join(proj, 'itch-io-kit/dist/itch-io/my-homebrew-html5.zip')));

  // 6. rom check writes screenshots under the scratch root (os.tmpdir()), not into the project
  const rom = run(['rom', 'check', '--frames', '15', '--presses', '']);
  assert.equal(rom.status, 0, rom.stdout + rom.stderr);
  assert.ok(fs.existsSync(path.join(scratchRoot(proj), 'rom-check/game/frame-0015.png')));
  assert.equal(fs.existsSync(path.join(proj, 'tmp/rom-check')), false, 'no tmp/rom-check in the project');

  // 7. node_modules/kitDir was never mutated
  assert.deepEqual(treeOf(kitDir), kitTreeBefore, 'kit inside node_modules/ is completely untouched');
});

test('external ROM project with empty or missing game/: never falls back to kit example/ and emits clear errors', () => {
  const empty = makeExternalProject('empty-game', { withRom: false, withGameDir: true });
  const docEmpty = empty.run(['doctor']);
  assert.equal(docEmpty.status, 1, 'doctor errors on empty game/');
  assert.match(docEmpty.stdout, /rom-count.*no \.fix file/);
  assert.match(docEmpty.stdout, /put a ROM in (itch-io-kit\/)?game\/, or pass --game <dir>/);
  assert.doesNotMatch(docEmpty.stdout, /using the example/);

  const buildEmpty = empty.run(['build', 'single']);
  assert.equal(buildEmpty.status, 1);
  assert.equal(fs.existsSync(path.join(empty.proj, 'itch-io-kit/dist')), false, 'nothing built');

  const noDir = makeExternalProject('no-game-dir', { withRom: false, withGameDir: false });
  const docMissing = noDir.run(['doctor']);
  assert.equal(docMissing.status, 1, 'doctor errors when game/ does not exist');
  assert.match(docMissing.stdout, /game-listing.*no such folder/);
  assert.match(docMissing.stdout, /put a ROM in (itch-io-kit\/)?game\/, or pass --game <dir>/);
  assert.doesNotMatch(docMissing.stdout, /using the example/);
});

test('external ROM project: doctor catches a missing kit dependency, even while ignoring kit devDependencies', () => {
  const broken = makeExternalProject('missing-dep', { extraKitDeps: { 'definitely-not-installed-xyz': '1.0.0' } });
  const doc = broken.run(['doctor', '--json']);
  assert.equal(doc.status, 1);
  const j = JSON.parse(doc.stdout);
  const dep = j.results.find((r) => r.id === 'dev-deps');
  assert.equal(dep.status, 'error');
  assert.match(dep.message, /definitely-not-installed-xyz/);
  assert.doesNotMatch(dep.message, /kit-only-dev-dep/);
});

test('--project <dir> flag and CONSOLE_KIT_PROJECT work from an unrelated cwd', () => {
  const { proj, bin } = makeExternalProject('flag-project');
  const otherCwd = path.join(BASE, 'unrelated-cwd');
  fs.mkdirSync(otherCwd, { recursive: true });
  fs.writeFileSync(path.join(proj, 'game/build-config.json'), JSON.stringify({ title: 'Flag Game', slug: 'flag-game' }));

  const runFromOther = (args, env = {}) => spawnSync(process.execPath, [bin, ...args], { cwd: otherCwd, encoding: 'utf8', env: { ...process.env, ...env } });

  // --project before suite
  const a = runFromOther(['--project', proj, 'config', 'get', 'title']);
  assert.equal(a.status, 0, a.stderr);
  assert.equal(a.stdout, 'Flag Game\n');

  // --project after suite
  const b = runFromOther(['config', 'get', 'title', '--project', proj]);
  assert.equal(b.status, 0, b.stderr);
  assert.equal(b.stdout, 'Flag Game\n');

  // --project=<dir>
  const c = runFromOther([`--project=${proj}`, 'config', 'get', 'slug']);
  assert.equal(c.status, 0, c.stderr);
  assert.equal(c.stdout, 'flag-game\n');

  // CONSOLE_KIT_PROJECT env var
  const d = runFromOther(['config', 'get', 'title'], { CONSOLE_KIT_PROJECT: proj });
  assert.equal(d.status, 0, d.stderr);
  assert.equal(d.stdout, 'Flag Game\n');

  // missing --project value exits 2
  const bad1 = runFromOther(['--project']);
  assert.equal(bad1.status, 2);
  assert.match(bad1.stderr, /--project needs a folder/);
  const bad2 = runFromOther(['--project=', 'doctor']);
  assert.equal(bad2.status, 2);
});

test('file:-linked kit invoked through node_modules/.bin/<cmd> detects external project from process.argv[1]', () => {
  // Kit lives OUTSIDE node_modules (like a sibling checkout linked with `npm install file:../my-kit`)
  const linkedKit = path.join(BASE, 'sibling-kit');
  fs.cpSync(FIXTURE_DIR, linkedKit, { recursive: true });
  fs.mkdirSync(path.join(linkedKit, 'node_modules/@jbaker-code'), { recursive: true });
  fs.symlinkSync(SDK_ROOT, path.join(linkedKit, 'node_modules/@jbaker-code/itch-io-console-kit'), 'dir');
  const linkedBefore = treeOf(linkedKit);

  const userProj = path.join(BASE, 'linked-user-game');
  fs.mkdirSync(path.join(userProj, 'node_modules/.bin'), { recursive: true });
  fs.mkdirSync(path.join(userProj, 'game'), { recursive: true });
  fs.copyFileSync(path.join(FIXTURE_DIR, 'example/game.fix'), path.join(userProj, 'game/game.fix'));
  fs.writeFileSync(path.join(userProj, 'game/build-config.json'), JSON.stringify({ title: 'Linked Game', slug: 'linked-game' }));
  const binLink = path.join(userProj, 'node_modules/.bin/fixture-itch');
  fs.symlinkSync(path.join(linkedKit, 'bin/fixture-itch'), binLink);

  const r = spawnSync(process.execPath, [binLink, 'build', 'single'], { cwd: userProj, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(fs.existsSync(path.join(userProj, 'itch-io-kit/dist/single-file/linked-game.html')));
  assert.deepEqual(treeOf(linkedKit), linkedBefore, 'sibling linked kit was not modified');
});

test('resolveFromKit finds hoisted project dependencies first, and loadKit honors Three Roots precedence', async () => {
  const { proj, kitDir } = makeExternalProject('resolve-test');
  const kitFile = path.join(kitDir, 'src/kit.mjs');

  const loaded = await loadKit({ kitFile, projectRoot: proj, env: {} });
  assert.equal(fs.realpathSync(loaded.root), fs.realpathSync(kitDir));
  assert.equal(fs.realpathSync(loaded.projectRoot), fs.realpathSync(proj));

  const hit = resolveFromKit(loaded.kit, 'hoisted-tool/package.json', { projectRoot: loaded.projectRoot });
  assert.ok(hit);
  assert.equal(hit.via, 'project');
  assert.equal(fs.realpathSync(hit.path), fs.realpathSync(path.join(proj, 'node_modules/hoisted-tool/package.json')));

  // CONSOLE_KIT_ROOT override keeps projectRoot === kit.root (existing test contract)
  const override = await loadKit({ kitFile, env: { CONSOLE_KIT_ROOT: kitDir } });
  assert.equal(override.projectRoot, override.root);

  // CONSOLE_KIT_PROJECT wins over CONSOLE_KIT_ROOT
  const explicit = await loadKit({ kitFile, env: { CONSOLE_KIT_ROOT: kitDir, CONSOLE_KIT_PROJECT: proj } });
  assert.equal(fs.realpathSync(explicit.projectRoot), fs.realpathSync(proj));

  // electronVersion reads from dependencies.electron as well as devDependencies.electron
  const depDir = path.join(BASE, 'electron-dep-pkg');
  fs.mkdirSync(depDir, { recursive: true });
  fs.writeFileSync(path.join(depDir, 'package.json'), JSON.stringify({ name: 'x', version: '1.0.0', dependencies: { electron: '45.0.0' } }));
  assert.equal(electronVersion(depDir), '45.0.0');
});

test('bare output dir with no package.json works via --project <dir> --game <dir> without ENOENT', () => {
  const { proj, bin } = makeExternalProject('bare-dir-kit-host');
  const bareOut = path.join(BASE, 'bare-scratch-output');
  fs.mkdirSync(bareOut, { recursive: true });
  const gameDir = path.join(proj, 'game');
  fs.writeFileSync(path.join(gameDir, 'build-config.json'), JSON.stringify({ title: 'Bare Output', slug: 'bare-output' }));

  const single = spawnSync(process.execPath, [bin, '--project', bareOut, 'build', 'single', '--game', gameDir], { cwd: bareOut, encoding: 'utf8' });
  assert.equal(single.status, 0, single.stdout + single.stderr);
  assert.ok(fs.existsSync(path.join(bareOut, 'itch-io-kit/dist/single-file/bare-output.html')));
  assert.equal(fs.existsSync(path.join(bareOut, 'package.json')), false, 'bare output dir still has no package.json');

  const check = spawnSync(process.execPath, [bin, '--project', bareOut, 'build', 'check'], { cwd: bareOut, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stdout + check.stderr);
  assert.match(check.stdout, /fresh/);

  const zip = spawnSync(process.execPath, [bin, '--project', bareOut, 'itch', 'zip', '--game', gameDir], { cwd: bareOut, encoding: 'utf8' });
  assert.equal(zip.status, 0, zip.stdout + zip.stderr);
  assert.ok(fs.existsSync(path.join(bareOut, 'itch-io-kit/dist/itch-io/bare-output-html5.zip')));
});
