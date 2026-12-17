/**
 * rom-zip.test.mjs — src/build/rom-zip.mjs (#1018) and the licenses/ placement (#1019) in the ROM zip and the desktop zip's folder.
 *
 * The ROM zip is built from example/ (the fixture's game) into a scratch folder under os.tmpdir() and read back with the system `unzip -l`.
 * Run: node --test src/tests/unit/rom-zip.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { planRomZip, writeRomZip, howToRunText, HOW_TO_RUN_NAME } from '../../build/rom-zip.mjs';
import { listZip, unzipTo } from '../../build/itch-zip.mjs';
import { ownOutputs, structuralOutput } from '../../build/output-set.mjs';
import { namesFor } from '../../build/names.mjs';
import { configFor } from '../../build/config.mjs';
import { listGameFolder } from '../../build/game-folder.mjs';
import { defineKit, KitError } from '../../kit/define-kit.mjs';
import * as pkg from '../../build/electron-package.mjs';
import spec from '../fixtures/console/src/kit.mjs';
import { fixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const kit = await fixtureKit();
const { loadConfig } = configFor(kit);
const ROOT = FIXTURE_DIR;
const EXAMPLE = path.join(ROOT, 'example');
const base = path.join(scratchRoot(SDK_ROOT), 'kit-polish-10', `unit-${process.pid}`);
let n = 0;
const scratch = () => { const d = path.join(base, String(++n)); fs.mkdirSync(d, { recursive: true }); return d; };
after(() => { if (base.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(base, { recursive: true, force: true }); });   // our own per-pid folder
const unzipList = (zip) => spawnSync('unzip', ['-l', zip], { encoding: 'utf8' }).stdout;
const plan0 = (k = kit) => planRomZip({ root: ROOT, gameDir: EXAMPLE, kit: k });
const FILES = ['LICENSE.txt', 'NOTICE.txt', 'NOTICE.console-kit.txt', 'LICENSE.fakecore.txt'].map((f) => `licenses/${f}`);

test('the ROM zip holds the raw ROM, a how-to-run note and the licences under licenses/, nothing loose but those two', () => {
  const plan = plan0();
  const listing = listGameFolder(EXAMPLE, { kit });
  assert.deepEqual(plan.entries.map((e) => e.name), [HOW_TO_RUN_NAME, listing.rom, ...FILES]);
  const out = scratch();
  const r = writeRomZip({ root: ROOT, plan, outDir: out, moveAside: () => null });
  assert.equal(path.basename(r.zipFile), 'fixture-demo-rom.zip');
  assert.deepEqual(r.names, plan.entries.map((e) => e.name));
  const ls = unzipList(r.zipFile);
  for (const name of plan.entries.map((e) => e.name)) assert.ok(ls.includes(name), `unzip -l lists ${name}\n${ls}`);
  assert.ok(!ls.includes('OFL.txt'), 'the ROM zip holds no font, so no font licence');
  assert.ok(r.names.filter((x) => !x.includes('/')).length === 2, 'only the how-to-run note and the ROM are in the root');
  const dir = scratch();
  unzipTo(r.zipFile, dir);
  assert.ok(fs.readFileSync(path.join(dir, listing.rom)).equals(fs.readFileSync(path.join(EXAMPLE, listing.rom))), 'the ROM is the game folder\'s, byte for byte');
  assert.match(fs.readFileSync(path.join(dir, 'licenses/NOTICE.console-kit.txt'), 'utf8'), /^@jbaker-code\/itch-io-console-kit/, 'NOTICE.console-kit.txt ships, under licenses/');
  assert.match(fs.readFileSync(path.join(dir, 'licenses/LICENSE.fakecore.txt'), 'utf8'), /fakecore stand-in licence/);
  const again = writeRomZip({ root: ROOT, plan, outDir: out, moveAside: () => assert.fail('same inputs, no move-aside') });
  assert.equal(again.unchanged, true, 'the same inputs give the same zip bytes');
});

test('the how-to-run note is the neutral default on the fixture, and carries the kit\'s blurb when the kit supplies one', () => {
  const text = plan0().howTo;
  assert.match(text, /^Fixture Demo v1\.0\.0 \(ROM\)\n=+\n/);
  assert.match(text, /plain Fixture Pocket ROM file/);
  assert.match(text, /On an emulator[\s\S]*On real hardware/);
  assert.match(text, /licenses folder/);
  assert.doesNotMatch(text, /<[a-z][^>]*>|\u25a0|\u25a1/, 'no placeholder marker and no square in the default text');
  assert.equal(text, howToRunText({ config: loadConfig(EXAMPLE, { harnessRoot: ROOT }).config, kit, rom: 'example.fix' }).replace(/example\.fix/g, plan0().rom), 'pure: same text for the same inputs');
  const blurb = 'Fixture Pocket cartridges need the 3-pin adapter.';
  const withBlurb = { ...kit, texts: { ...kit.texts, romHowToRun: blurb } };
  assert.ok(plan0(withBlurb).howTo.endsWith(`\n\n${blurb}\n`), 'the kit\'s blurb follows the default text, verbatim');
  assert.ok(!text.includes(blurb));
});

test('texts.romHowToRun is optional, and when present a non-empty string', () => {
  assert.doesNotThrow(() => defineKit({ ...spec, texts: { ...spec.texts, romHowToRun: 'A blurb.' } }));
  assert.doesNotThrow(() => defineKit(spec));
  for (const bad of ['', 7]) assert.throws(() => defineKit({ ...spec, texts: { ...spec.texts, romHowToRun: bad } }), (e) => e instanceof KitError && /texts\.romHowToRun must be a non-empty string/.test(e.problems.join('\n')));
});

test('the ROM zip is a recognised output: named, owned (M5), listed by `build all`\'s structural check', () => {
  const { config } = loadConfig(EXAMPLE, { harnessRoot: ROOT });
  const names = namesFor(kit).outputNames(config, { projectRoot: ROOT });
  assert.match(names.romZip, /\/dist\/rom\/fixture-demo-rom\.zip$/);
  const dist = path.join(ROOT, 'itch-io-kit/dist');
  const set = ownOutputs({ root: ROOT, config, kit, dist });
  assert.ok(set.own.has('rom/fixture-demo-rom.zip') && set.isOwn('rom/fixture-demo-rom.zip'));
  assert.ok(set.isOutput('rom/other-game-rom.zip') && !set.isOwn('rom/other-game-rom.zip'), 'another game\'s ROM zip is an output, not ours');
  assert.ok(!set.isOutput('rom/notes.txt'), 'an unrelated file in rom/ is not an output');
  assert.ok(structuralOutput('rom/fixture-demo-rom.zip') && !structuralOutput('rom/x.txt'));
});

test('the desktop zip\'s folder keeps every licence under licenses/: macOS beside the README, Windows inside the app folder (a loose Electron file is moved, not copied twice)', () => {
  const { config, harnessVersion } = loadConfig(EXAMPLE, { harnessRoot: ROOT });
  const listing = listGameFolder(EXAMPLE, { kit });
  const electronZip = path.join(scratch(), 'electron.zip');
  const src = scratch();
  fs.writeFileSync(path.join(src, 'LICENSE'), 'electron licence');
  fs.writeFileSync(path.join(src, 'LICENSES.chromium.html'), 'chromium licences');
  assert.equal(spawnSync('zip', ['-q', '-X', '-j', electronZip, 'LICENSE', 'LICENSES.chromium.html'], { cwd: src }).status, 0);
  for (const [which, arch, appRel] of [['mac', 'arm64', 'Fixture Demo.app'], ['win', 'x64', 'Fixture Demo']]) {
    const plan = pkg.planZip({ root: ROOT, gameDir: EXAMPLE, kit, config, harnessVersion, listing, os: which, arch });
    const stage = scratch();
    const app = path.join(stage, 'built', appRel);
    fs.mkdirSync(app, { recursive: true });
    if (which === 'win') fs.writeFileSync(path.join(app, 'LICENSE.electron.txt'), 'electron-builder put this next to the exe');
    const { folder } = pkg.assembleFolder({ plan, app, stageDir: path.join(stage, 'out'), electronZip });
    const kitLic = fs.readdirSync(path.join(folder, 'licenses')).sort();
    assert.deepEqual(kitLic.filter((f) => !/electron|chromium/i.test(f)), ['LICENSE.fakecore.txt', 'LICENSE.txt', 'NOTICE.console-kit.txt', 'NOTICE.txt', 'OFL.txt'], `${which}: the kit's licences, the SDK notice and the font licence are under licenses/ beside the README`);
    const loose = fs.readdirSync(folder).filter((f) => /^(LICENSE|NOTICE|OFL)[.\w-]*\.(txt|html)$/i.test(f));
    assert.deepEqual(loose, [], `${which}: no licence file loose in the zip folder's root`);
    const licDir = which === 'mac' ? path.join(folder, 'licenses') : path.join(folder, appRel, 'licenses');
    assert.ok(fs.existsSync(path.join(licDir, 'LICENSE.electron.txt')) && fs.existsSync(path.join(licDir, 'LICENSES.chromium.html')), `${which}: Electron's own licences are in ${path.relative(folder, licDir)}`);
    if (which === 'win') {
      assert.equal(fs.readFileSync(path.join(licDir, 'LICENSE.electron.txt'), 'utf8'), 'electron-builder put this next to the exe', 'the loose file moved into licenses/');
      assert.ok(!fs.existsSync(path.join(app, 'LICENSE.electron.txt')), 'and is no longer next to the exe');
      assert.equal(fs.readFileSync(path.join(licDir, 'LICENSES.chromium.html'), 'utf8'), 'chromium licences', 'a missing one is taken from the Electron release zip');
    }
  }
});
