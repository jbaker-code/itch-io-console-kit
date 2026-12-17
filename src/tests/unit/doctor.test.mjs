/**
 * doctor.test.mjs — the doctor: the ordered checks in src/build/doctor.mjs, the PNG/SVG reader in
 * src/build/image.mjs, and the `doctor run|list` and `build all` verbs.
 *
 * Unit: the ordered id list, the shape of every check, the runner (never prints, survives a throwing
 * check, `only`), each check against hand-built contexts and against the fixture folders (each trips
 * exactly the check it is for and no other error), the boot check against fake adapters and a real
 * crashing ROM, the limits at and past their edges, the icon reader.
 * CLI: the verbs spawned against example/ and the fixtures: output lines, --json, exit codes, `build all`.
 * Runs against the fixture console (src/tests/fixtures/console) and the shared game-folder fixtures. Scratch (copies of fixture folders, 1,001 generated files): os.tmpdir()/itch-io-console-kit/t1-04/, removed in after().
 * Run: node --test src/tests/unit/doctor.test.mjs
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  checks, SECTIONS, LIMITS, runBoot, runDoctor, renderDoctor, doctorJson, gatherContext, doctorReport, findPlaceholders, compareVersions,
} from '../../build/doctor.mjs';
import { fixtureKit, copyFixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { makeRom } from '../fixtures/console/make-rom.mjs';
import { readImage } from '../../build/image.mjs';
import { encodePng } from '../../build/png.mjs';
import { scratchRoot } from '../../build/scratch-root.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';

const kit = await fixtureKit();
const ROOT = FIXTURE_DIR;                       // the fixture kit's folder: its package.json is the kit's, read only here
const FIX = path.join(FIXTURE_DIR, '..');       // the shared game-folder fixtures
const copy = await copyFixtureKit();            // for the spawned CLI tests
after(() => copy.cleanup());
const CLI = path.join(copy.dir, 'bin/fixture-itch');

const IDS = [
  'node-version', 'dev-deps', 'playwright-chromium', 'free-disk',
  'game-folder', 'game-listing',
  'rom-count', 'rom-header', 'rom-size', 'rom-mapper',
  'rom-boot', 'rom-picture',
  'config-valid', 'config-slug', 'config-version', 'config-keymap', 'config-names', 'config-desktop', 'config-features', 'config-legacy-file', 'paths-legacy-layout',
  'privacy-policy', 'about-text', 'itch-listing', 'title-set', 'contact-email', 'copyright-set', 'share-url-set', 'text-placeholders',
  'icon-present', 'icon-format',
  'passthrough-reserved', 'passthrough-limits', 'passthrough-names',
];

const made = [];
after(() => {
  for (const d of made) if (d.startsWith(fs.realpathSync(os.tmpdir()) + path.sep)) fs.rmSync(d, { recursive: true, force: true });
});
let counter = 0;
function scratch(name) {
  const dir = path.join(scratchRoot(SDK_ROOT), 't1-04', `${name}-${process.pid}-${counter++}`);
  fs.mkdirSync(dir, { recursive: true });
  made.push(dir);
  return dir;
}

// A copy of the `good` fixture's essentials (ROM, config, about, privacy, icon), with edits applied.
function goodCopy(name, edit = () => {}) {
  const dir = scratch(name);
  for (const f of ['game.fix', 'build-config.json', 'about.md', 'privacy-policy.txt', 'icon.svg']) fs.copyFileSync(path.join(FIX, 'good', f), path.join(dir, f));
  edit(dir);
  return dir;
}
const editConfig = (fn) => (dir) => {
  const file = path.join(dir, 'build-config.json');
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8'));
  fn(cfg);
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
};

const PLENTY = () => 50 * 1024 ** 3; // free disk is injected so no test depends on this machine's disk
// Playwright's Chromium is injected too: the real lookup is tested on its own below, no other test depends on this machine's browser cache
const CHROMIUM = () => ({ chromiumPath: '/fake/chromium', chromiumFound: true });
const gather = (dir) => gatherContext({ root: ROOT, cwd: ROOT, game: dir, kit, freeDisk: PLENTY, chromium: CHROMIUM });
const report = async (dir) => runDoctor(await await gather(dir));
const ids = (rs) => rs.map((r) => r.id);
const byId = (outcome, id) => outcome.results.find((r) => r.id === id);

const tinyRom = (o = {}) => makeRom({ cart: 1, ...o });
const FIXT_HEADER = { format: 'FIXT', cartType: 1, flags: 0, seed: 1, payloadSize: 16, fileSize: 23, expectedSize: 23, warnings: [] };

// a context with everything fine, built by hand (no disk), for testing one check at a time
function fineCtx(over = {}) {
  return {
    cwd: ROOT, root: ROOT, kit, boot: null, node: '26.13.0', nodeFloor: '20.11', freeDiskBytes: 50 * 1024 ** 3, depsMissing: [],
    game: { dir: '/g', source: 'game' }, gameError: null,
    listing: { dir: '/g', rom: 'a.fix', config: null, privacy: 'privacy-policy.txt', about: 'about.md', icon: 'icon.svg', itchListing: 'itch-listing.md', passThrough: [], ignored: [] },
    listingError: null, config: null, configError: null, configRaw: null,
    romFile: 'a.fix', romBytes: tinyRom(), header: null, romError: null, supportedMappers: [1, 2, 3],
    texts: { privacy: { file: 'privacy-policy.txt', text: 'fine' }, about: { file: 'about.md', text: 'fine' }, itchListing: { file: 'itch-listing.md', text: 'fine' } },
    icon: null, files: [{ file: 'a.fix', size: 100 }], createAdapter: undefined,
    ...over,
  };
}
const run = (id, ctx) => runDoctor(ctx).results.find((r) => r.id === id);

// ---- the list

test('the checks are these ids, in this order, one per prd § 8 item', async () => {
  assert.deepEqual(checks.map((c) => c.id), IDS);
});

test('every check has an id, a level, a section, a description and a run function; ids are unique; sections only move forward', async () => {
  assert.equal(new Set(ids(checks)).size, checks.length);
  let last = -1;
  for (const c of checks) {
    assert.match(c.id, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(c.level === 'error' || c.level === 'warn', c.id);
    assert.ok(SECTIONS.includes(c.section), c.id);
    assert.ok((typeof c.describe === 'string' ? c.describe : c.describe({ kit })).length > 10, c.id);
    assert.equal(typeof c.run, 'function', c.id);
    const at = SECTIONS.indexOf(c.section);
    assert.ok(at >= last, `${c.id} goes back to an earlier section`);
    last = at;
  }
  assert.ok(Object.isFrozen(checks));
});

// ---- the runner

test('runDoctor returns { results, errors, warnings } with one result per check, and prints nothing', async () => {
  const writes = [];
  const realWrite = process.stdout.write;
  const realErr = process.stderr.write;
  const realLog = console.log;
  process.stdout.write = (c) => { writes.push(String(c)); return true; };
  process.stderr.write = (c) => { writes.push(String(c)); return true; };
  console.log = (...a) => writes.push(a.join(' '));
  let outcome;
  try { outcome = runDoctor(fineCtx({ header: null })); } finally {
    process.stdout.write = realWrite; process.stderr.write = realErr; console.log = realLog;
  }
  assert.deepEqual(writes, []);
  assert.deepEqual(Object.keys(outcome).sort(), ['errors', 'results', 'warnings']);
  assert.deepEqual(ids(outcome.results), IDS);
  for (const r of outcome.results) assert.ok(['ok', 'warn', 'error', 'skip'].includes(r.status), r.id);
});

test('errors and warnings are the failing results of each level', async () => {
  const o = runDoctor(fineCtx({ node: '12.0.0', listing: { ...fineCtx().listing, about: null } }));
  assert.deepEqual(ids(o.errors), ['node-version']);
  assert.deepEqual(ids(o.warnings), ['about-text']);
});

test('itch-listing: a missing file and placeholders left in it each warn; a filled one is ok', async () => {
  const l = fineCtx().listing;
  assert.equal(run('itch-listing', fineCtx()).status, 'ok');
  const none = run('itch-listing', fineCtx({ listing: { ...l, itchListing: null } }));
  assert.equal(none.status, 'warn');
  assert.match(none.message, /no itch-listing\.md.*--init/);
  const left = run('itch-listing', fineCtx({ texts: { privacy: null, about: null, itchListing: { file: 'itch-listing.md', text: '# t\n\n<one sentence tagline>\n\nfine\n<#hex>\n' } } }));
  assert.equal(left.status, 'warn');
  assert.match(left.message, /2 placeholders left in itch-listing\.md/);
  assert.match(left.detail.join('\n'), /line 3: <one sentence tagline>/);
});

test('a check that throws becomes an error result, the rest still run', async () => {
  const ctx = fineCtx();
  Object.defineProperty(ctx, 'node', { get() { throw new Error('boom'); } });
  const o = runDoctor(ctx);
  const r = byId(o, 'node-version');
  assert.equal(r.status, 'error');
  assert.match(r.message, /the check itself failed: boom/);
  assert.equal(o.results.length, checks.length);
});

test('`only` limits the run to the named sections', async () => {
  const o = runDoctor(fineCtx(), { only: ['config', 'texts'] });
  assert.ok(o.results.length > 0);
  for (const r of o.results) assert.ok(['config', 'texts'].includes(r.section));
});

// ---- 1. environment

test('node-version: below the floor is an error, at or above is ok', async () => {
  assert.equal(run('node-version', fineCtx({ node: '18.19.0' })).status, 'error');
  assert.equal(run('node-version', fineCtx({ node: '20.10.9' })).status, 'error');
  assert.equal(run('node-version', fineCtx({ node: '20.11.0' })).status, 'ok');
  assert.equal(run('node-version', fineCtx({ node: '26.13.0' })).status, 'ok');
  assert.equal(run('node-version', fineCtx({ node: '22.0.0', nodeFloor: '24' })).status, 'error');
  assert.ok(compareVersions('20.11.1', '20.11') > 0 && compareVersions('9.0.0', '20.11') < 0 && compareVersions('20.11.0', '20.11') === 0);
});

test('dev-deps: names the missing ones', async () => {
  const r = run('dev-deps', fineCtx({ depsMissing: ['fakepkg'] }));
  assert.equal(r.status, 'error');
  assert.match(r.message, /fakepkg/);
  assert.equal(run('dev-deps', fineCtx()).status, 'ok');
});

test('playwright-chromium: found is ok, a missing binary is a warning that says the install command, no Playwright says npm install first', async () => {
  assert.equal(run('playwright-chromium', fineCtx({ chromiumPath: '/x/chrome', chromiumFound: true })).status, 'ok');
  const gone = run('playwright-chromium', fineCtx({ chromiumPath: '/x/chrome', chromiumFound: false }));
  assert.equal(gone.status, 'warn');
  assert.match(gone.message, /\/x\/chrome/);
  assert.deepEqual(gone.detail, ['run `npx playwright install chromium`']);
  const none = run('playwright-chromium', fineCtx({ chromiumPath: null, chromiumFound: false }));
  assert.equal(none.status, 'warn');
  assert.match(none.detail[0], /npx playwright install chromium/);
  assert.equal(run('playwright-chromium', fineCtx()).status, 'ok', 'a hand-built context that did not look says not checked');
});

test('playwright-chromium: gatherContext looks at the real project: the path is a string and chromiumFound says whether the file is there', async () => {
  const ctx = await gatherContext({ kit, root: ROOT, cwd: ROOT, game: path.join(ROOT, 'example'), kit, freeDisk: PLENTY });
  assert.equal(typeof ctx.chromiumPath, 'string');
  assert.equal(ctx.chromiumFound, fs.existsSync(ctx.chromiumPath));
  const bare = scratch('no-playwright');
  fs.writeFileSync(path.join(bare, 'package.json'), '{"version":"0.0.1"}');
  const noPlaywright = await gatherContext({ kit, root: bare, cwd: ROOT, game: path.join(ROOT, 'example'), kit, freeDisk: PLENTY });
  // the SDK looks in the kit's node_modules first and then its own (importFromKit): a kit root with none still finds the SDK's copy
  assert.equal(typeof noPlaywright.chromiumPath, 'string', 'a root with no node_modules falls back to the SDK\'s Playwright');
  const none = await gatherContext({ kit, root: bare, cwd: ROOT, game: path.join(ROOT, 'example'), kit, freeDisk: PLENTY, chromium: async () => ({ chromiumPath: null, chromiumFound: false }) });
  assert.equal(none.chromiumPath, null);
  assert.equal(none.chromiumFound, false);
});

test('config-features: a v1.1 features switch turned on is a warning that names it and the fix; off or default is ok', async () => {
  const withFeatures = (features) => fineCtx({ config: { config: { features } } });
  assert.equal(run('config-features', withFeatures({ gamepad: false, touchControls: false })).status, 'ok');
  const one = run('config-features', withFeatures({ gamepad: true, startScreen: true }));
  assert.equal(one.status, 'warn');
  assert.match(one.message, /^features\.gamepad is on, and nothing in this version reads it/);
  assert.match(one.detail[0], /config set features\.gamepad=false/);
  const two = run('config-features', withFeatures({ saveStates: true, runtimeRemap: true, gamepad: true }));
  assert.match(two.message, /^features\.runtimeRemap, features\.saveStates, features\.gamepad are on/);
  assert.equal(run('config-features', withFeatures({ startScreen: false })).status, 'ok', 'a shipped switch turned off is not this warning');
  assert.equal(run('config-features', fineCtx({ game: null })).status, 'skip');
  const dir = goodCopy('features-on', editConfig((c) => { c.features = { saveStates: true }; }));
  assert.match(byId(await report(dir), 'config-features').message, /^features\.saveStates is on/);
});

test('config-features: touchControls is a real switch now (N4): on never warns, even when the kit schema still tags it (v1.1); the other three still do', () => {
  const withFeatures = (features) => fineCtx({ config: { config: { features } } });
  assert.equal(run('config-features', withFeatures({ touchControls: true })).status, 'ok');
  const tagged = fineCtx({ config: { config: { features: { touchControls: true } } } });
  assert.ok(tagged.kit.schema.KEYS.some((e) => e.key === 'features.touchControls'), 'the fixture schema defines the switch');
  const mixed = run('config-features', withFeatures({ touchControls: true, gamepad: true, runtimeRemap: true, saveStates: true }));
  assert.equal(mixed.status, 'warn');
  assert.match(mixed.message, /^features\.runtimeRemap, features\.saveStates, features\.gamepad are on/);
  assert.doesNotMatch(mixed.message, /touchControls/);
  const staleSchema = fineCtx({ config: { config: { features: { touchControls: true } } } });
  const keys = staleSchema.kit.schema.KEYS.map((e) => (e.key === 'features.touchControls' ? { ...e, description: 'On-screen touch controls for phones (v1.1).' } : e));
  const old = { ...staleSchema, kit: { ...staleSchema.kit, schema: { ...staleSchema.kit.schema, KEYS: keys } } };
  assert.equal(run('config-features', old).status, 'ok', 'a schema that still says (v1.1) does not bring the warning back');
});

test('free-disk: null says "not checked", little space is an error, plenty is ok', async () => {
  const nul = run('free-disk', fineCtx({ freeDiskBytes: null }));
  assert.equal(nul.status, 'ok');
  assert.match(nul.message, /not checked/);
  assert.equal(run('free-disk', fineCtx({ freeDiskBytes: 500 * 1024 ** 2 })).status, 'error');
  assert.equal(run('free-disk', fineCtx({ freeDiskBytes: 3 * 1024 ** 3 })).status, 'ok');
});

test('gatherContext fills the machine facts and reads the real package.json', async () => {
  const ctx = await gather(path.join(FIX, 'good'));
  assert.equal(ctx.node, process.versions.node);
  assert.equal(ctx.nodeFloor, '20.11');
  assert.deepEqual(ctx.depsMissing, []);
  assert.equal(ctx.freeDiskBytes, 50 * 1024 ** 3);
  assert.ok(ctx.supportedMappers.includes(2));
  assert.equal(ctx.game.source, 'flag');
});

// ---- 2. game folder

test('game-folder: a missing --game folder is the one error, everything after it skips', async () => {
  const o = await report(path.join(scratchRoot(SDK_ROOT), 'no-such-folder'));
  assert.deepEqual(ids(o.errors), ['game-folder']);
  assert.match(byId(o, 'game-folder').message, /no such folder/);
  for (const id of ['game-listing', 'rom-count', 'config-valid', 'passthrough-limits']) assert.equal(byId(o, id).status, 'skip', id);
});

// ---- the fixtures: each trips exactly the check it is for

const TABLE = [
  // fixture, the errors it must give (exactly), warnings it must also give (subset)
  ['good', [], []],
  ['no-rom', ['rom-count'], []],
  ['two-roms', ['rom-count'], []],
  ['bad-header', ['rom-header'], []],
  ['bad-mapper', ['rom-mapper'], []],
  ['dup-keys', ['config-keymap'], []],
  ['reserved-name', ['passthrough-reserved'], []],
  ['placeholder-text', [], ['text-placeholders', 'contact-email']],
  ['big-icon', [], ['icon-format']],
];
for (const [fixture, errors, warns] of TABLE) {
  test(`fixture ${fixture}: errors are exactly [${errors.join(', ')}]`, async () => {
    const o = await report(path.join(FIX, fixture));
    assert.deepEqual(ids(o.errors), errors);
    for (const w of warns) assert.equal(byId(o, w).status, 'warn', w);
  });
}

test('fixture good: the only warnings are the v1.1 feature switch and the missing itch-listing.md (the fixture ROM\'s picture changes, so no rom-picture warning); the game\'s LICENSE.txt is a conventional name, not a capitals warning', async () => {
  const o = await report(path.join(FIX, 'good'));
  assert.deepEqual(ids(o.warnings), ['config-features', 'config-legacy-file', 'itch-listing'], 'the fixture turns features.gamepad on, which the doctor says nothing reads yet, and keeps its settings in the old build-config.json');
  assert.equal(byId(o, 'passthrough-names').status, 'ok');
});

test('passthrough-names: LICENSE.txt, LICENSE.md, COPYING and licence still pass; other capitals still warn', async () => {
  const dir = goodCopy('licence-names', (d) => {
    for (const f of ['LICENSE.md', 'COPYING', 'Licence.txt', 'My Notes.txt']) fs.writeFileSync(path.join(d, f), 'x');
  });
  const r = byId(await report(dir), 'passthrough-names');
  assert.equal(r.status, 'warn');
  assert.deepEqual(r.detail, ['My Notes.txt']);
});

test('passthrough-reserved: LICENSE.txt and LICENSE.game.txt together is an error naming both files', async () => {
  const dir = goodCopy('licence-collision', (d) => { for (const f of ['LICENSE.txt', 'LICENSE.game.txt']) fs.writeFileSync(path.join(d, f), 'x'); });
  const o = await report(dir);
  const r = byId(o, 'passthrough-reserved');
  assert.equal(r.status, 'error');
  assert.match([r.message, ...(r.detail ?? [])].join(' '), /LICENSE\.txt and LICENSE\.game\.txt are both here/);
  assert.ok(ids(o.errors).includes('passthrough-reserved'));
});

test('title-set: a placeholder title warns (a null one is named after the ROM, so it is set), a real title is ok', async () => {
  const bad = await report(goodCopy('title', editConfig((c) => { c.title = '<Product Name>'; })));
  assert.equal(byId(bad, 'title-set').status, 'warn');
  assert.match(byId(bad, 'title-set').message, /title is still the placeholder <Product Name>/);
  assert.equal(byId(await report(path.join(FIX, 'good')), 'title-set').status, 'ok');
});

test('findPlaceholders: real HTML element names (section, center, …) are not placeholders; a template slot still is', async () => {
  assert.deepEqual(findPlaceholders('<section>a</section>\n<center>b</center>\n<font color="red">c</font>\n<nav>d</nav>'), []);
  assert.deepEqual(findPlaceholders('<title> and <date>').map((h) => h.text), ['<title>', '<date>']);
});

test('fixture dup-keys: the message names both keys; the clash hides no other check', async () => {
  const o = await report(path.join(FIX, 'dup-keys'));
  assert.match(byId(o, 'config-keymap').message, /keymap\.player1\.b.*already used by keymap\.player1\.a/);
  assert.equal(byId(o, 'config-valid').status, 'ok');
});

test('config-keymap: the button count in the ok line is the kit\'s (the fixture has seven, not the NES\'s eight)', async () => {
  const o = await report(path.join(FIX, 'good'));
  const r = byId(o, 'config-keymap');
  assert.equal(r.status, 'ok');
  assert.match(r.message, /^all 7 buttons and the four hotkeys are mapped/);
  assert.equal(kit.schema.BUTTONS.length, 7);
});

test('fixture bad-mapper: says which cart type and lists what fakecore runs; the boot is skipped, not a second error', async () => {
  const o = await report(path.join(FIX, 'bad-mapper'));
  assert.match(byId(o, 'rom-mapper').message, /cart type 9 is not one fakecore runs/);
  assert.match(byId(o, 'rom-mapper').detail[0], /fakecore runs cart types 1, 2, 3/);
  assert.equal(byId(o, 'rom-boot').status, 'skip');
});

test('fixture big-icon: the IHDR says 512 × 512, the warning says so', async () => {
  assert.match(byId(await report(path.join(FIX, 'big-icon')), 'icon-format').message, /512 × 512, it should be 1024 × 1024/);
});

test('fixture placeholder-text: both texts are scanned and the lines are named', async () => {
  const r = byId(await report(path.join(FIX, 'placeholder-text')), 'text-placeholders');
  assert.equal(r.status, 'warn');
  assert.ok(r.detail.some((d) => d.startsWith('about.md line')));
  assert.ok(r.detail.some((d) => d.startsWith('privacy-policy.txt line')));
});

test('example/: every check is ok (33 of 33): no warning, no error, nothing skipped', async () => {
  const o = await report(path.join(ROOT, 'example'));
  assert.deepEqual(ids(o.errors), []);
  assert.deepEqual(ids(o.warnings), []);
  assert.equal(o.results.length, IDS.length);
  for (const r of o.results) assert.equal(r.status, 'ok', `${r.id} is ${r.status}: ${r.message}`);
  assert.match(byId(o, 'rom-boot').message, /ran \d+ frames with no emulator error/);
  assert.equal(byId(o, 'rom-picture').status, 'ok');
  assert.equal(byId(o, 'contact-email').message, 'fixture@example.com');
  assert.equal(byId(o, 'icon-present').message, 'icon.svg');
  assert.equal(byId(o, 'icon-format').message, 'icon.svg is an SVG');
  assert.equal(byId(o, 'text-placeholders').status, 'ok');
});

// ---- 3. ROM

test('rom-count: a `rom` key that names no file is the error, with its message', async () => {
  const dir = goodCopy('rom-missing', editConfig((c) => { c.rom = 'other.fix'; }));
  const o = await report(dir);
  // the loader refuses the value too, so config-valid carries it; the listing says it under rom-count
  assert.equal(byId(o, 'rom-count').status, 'error');
  assert.match(byId(o, 'rom-count').message, /other\.fix/);
});

test('rom-size: a header that says the file is cut short is a warning that quotes it; the fixture header never says so', async () => {
  const short = { ...FIXT_HEADER, warnings: ['the file is 20 bytes, the header says 40: it is cut short'] };
  const r = run('rom-size', fineCtx({ header: short }));
  assert.equal(r.status, 'warn');
  assert.match(r.message, /cut short/);
  assert.equal(run('rom-size', fineCtx({ header: FIXT_HEADER })).status, 'ok');
  const o = await report(goodCopy('cut-short', (d) => { const f = path.join(d, 'game.fix'); fs.writeFileSync(f, fs.readFileSync(f).subarray(0, 12)); }));
  assert.equal(byId(o, 'rom-size').status, 'ok', 'a fixture ROM is as long as it is: the kit\'s readHeader decides what a warning is');
});

// ---- 4. boot

// A fake adapter: `frames` is called with the frame number and may throw or change the picture.
function fakeAdapter({ throwAt = null, changeAt = null, loadError = null, later = false } = {}) {
  const make = () => {
    let n = 0;
    const pix = new Uint8ClampedArray(96 * 64 * 4);
    return {
      constants: { width: 96, height: 64 },
      load() { if (loadError) throw new Error(loadError); },
      frame() {
        n++;
        if (n === throwAt) throw new Error('Game crashed, invalid opcode at address $c000');
        if (changeAt !== null && n >= changeAt) pix[(32 * 96 + 50) * 4] = 255;
      },
      pixels() { return pix; },
      audioSamples() { return null; },
    };
  };
  return later ? async () => make() : make;   // later: an asynchronous factory, as a WebAssembly core may need
}
// the boot result gatherContext precomputes (R9), made from a fake adapter the same way
const bootCtx = async (adapter, extra = {}) => fineCtx({
  boot: await runBoot({ createAdapter: adapter, romBytes: tinyRom() }),
  header: FIXT_HEADER,
  ...extra,
});

test('rom-boot: a throw on frame 5 is an error naming the frame; the picture check then skips', async () => {
  const ctx = await bootCtx(fakeAdapter({ throwAt: 5 }));
  const boot = run('rom-boot', ctx);
  assert.equal(boot.status, 'error');
  assert.match(boot.message, /stopped on frame 5: Game crashed, invalid opcode/);
  assert.equal(run('rom-picture', ctx).status, 'skip');
});

test('rom-boot: a load that throws is an error; a ROM whose variant is not supported is skipped, not run', async () => {
  assert.match(run('rom-boot', await bootCtx(fakeAdapter({ loadError: 'Not a valid FIXT ROM.' }))).message, /the emulator refused the ROM: Not a valid FIXT ROM/);
  const ctx = await bootCtx(fakeAdapter({ throwAt: 1 }));
  ctx.supportedMappers = [2, 3];
  assert.equal(run('rom-boot', ctx).status, 'skip');
});

test('rom-picture: never changing is a warning after 240 frames; a change at frame 200 is fine; the boot runs at least 120 frames', async () => {
  const flat = await bootCtx(fakeAdapter());
  assert.equal(run('rom-boot', flat).status, 'ok');
  assert.match(run('rom-boot', flat).message, /ran 240 frames/);
  assert.equal(run('rom-picture', flat).status, 'warn');
  assert.match(run('rom-picture', flat).message, /first 240 frames is one flat colour/);
  const late = await bootCtx(fakeAdapter({ changeAt: 200 }));
  assert.equal(run('rom-picture', late).status, 'ok');
  assert.match(run('rom-boot', late).message, /ran 200 frames/);
  const early = await bootCtx(fakeAdapter({ changeAt: 3 }));
  assert.match(run('rom-boot', early).message, /ran 120 frames/);
});

test('runBoot: the same results from a synchronous and an asynchronous adapter factory, and skipColumns is passed to the flat-colour test', async () => {
  for (const opts of [{ changeAt: 200 }, { throwAt: 5 }, {}, { loadError: 'bad' }]) {
    const sync = await runBoot({ createAdapter: fakeAdapter(opts), romBytes: tinyRom() });
    const later = await runBoot({ createAdapter: fakeAdapter({ ...opts, later: true }), romBytes: tinyRom() });
    assert.deepEqual(later, sync, JSON.stringify(opts));
  }
  // the changing pixel is in column 50: ignoring the 60 leftmost columns cannot see it, ignoring 8 can
  assert.equal((await runBoot({ createAdapter: fakeAdapter({ changeAt: 3 }), romBytes: tinyRom(), skipColumns: 8 })).varied, true);
  assert.equal((await runBoot({ createAdapter: fakeAdapter({ changeAt: 3 }), romBytes: tinyRom(), skipColumns: 60 })).varied, false);
  assert.equal(run('rom-boot', fineCtx({ header: FIXT_HEADER })).status, 'error', 'a hand-built ctx with no boot says so rather than passing');
});

test('rom-boot with the real fixture core: a ROM that crashes on frame 5 (flag bit 0) is the one error, and a good ROM boots', async () => {
  const dir = goodCopy('jam', (d) => fs.writeFileSync(path.join(d, 'game.fix'), tinyRom({ flags: 1 })));
  const o = await report(dir);
  assert.deepEqual(ids(o.errors), ['rom-boot']);
  assert.match(byId(o, 'rom-boot').message, /stopped on frame 5: the fixture core crashed on frame 5/);
  const ok = await report(path.join(FIX, 'good'));
  assert.match(byId(ok, 'rom-boot').message, /ran \d+ frames with no emulator error/);
  const flat = await report(goodCopy('flat', (d) => fs.writeFileSync(path.join(d, 'game.fix'), tinyRom({ flags: 2 }))));
  assert.equal(byId(flat, 'rom-picture').status, 'warn');
});

// ---- 5. config

test('config: a slug that is not kebab-case trips config-slug only', async () => {
  const o = await report(goodCopy('slug', editConfig((c) => { c.slug = 'Bad Slug'; })));
  assert.deepEqual(ids(o.errors), ['config-slug']);
  assert.match(byId(o, 'config-slug').message, /slug is "Bad Slug"/);
});

test('config: a version that is not semver trips config-version only', async () => {
  const o = await report(goodCopy('version', editConfig((c) => { c.version = '1.0'; })));
  assert.deepEqual(ids(o.errors), ['config-version']);
});

test('config: an unknown key and a wrong type trip config-valid only, and name the key', async () => {
  const o = await report(goodCopy('unknown', editConfig((c) => { c.frobnicate = 1; c.title = 5; })));
  assert.deepEqual(ids(o.errors), ['config-valid']);
  assert.match(byId(o, 'config-valid').message + byId(o, 'config-valid').detail.join(' '), /frobnicate/);
  assert.match(byId(o, 'config-valid').message + byId(o, 'config-valid').detail.join(' '), /title/);
});

test('config: a file that is not JSON trips config-valid; the other config checks skip', async () => {
  const o = await report(goodCopy('not-json', (d) => fs.writeFileSync(path.join(d, 'build-config.json'), '{ nope')));
  assert.deepEqual(ids(o.errors), ['config-valid']);
  assert.match(byId(o, 'config-valid').message, /not valid JSON/);
  for (const id of ['config-slug', 'config-version', 'config-keymap', 'config-names', 'contact-email']) assert.equal(byId(o, id).status, 'skip', id);
});

test('config-keymap: a duplicate is found even while another key is bad (the loader hides it then)', async () => {
  const o = await report(goodCopy('dup-and-bad', editConfig((c) => { c.keymap.player1.b = c.keymap.player1.a; c.title = 5; })));
  assert.deepEqual(ids(o.errors).sort(), ['config-keymap', 'config-valid']);
});

test('config-keymap: a player 2 key that repeats a player 1 key, and a key code that does not exist', async () => {
  const p2 = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'KeyK', b: 'KeyL', start: 'Digit1', select: 'Digit2' };
  const o = await report(goodCopy('p2', editConfig((c) => { c.keymap.player2 = p2; })));
  assert.equal(byId(o, 'config-keymap').status, 'error');   // KeyK is player 1's a in the good config
  const o2 = await report(goodCopy('badcode', editConfig((c) => { c.keymap.player1.up = 'UpArrow'; })));
  assert.deepEqual(ids(o2.errors), ['config-keymap']);
});

test('config-names: no {version} in the desktop zip is a warning, an unknown placeholder is an error', async () => {
  const warn = await report(goodCopy('names-warn', editConfig((c) => { c.names = { desktopZip: '{slug}-{os}-{arch}.zip' }; })));
  assert.deepEqual(ids(warn.errors), []);
  assert.equal(byId(warn, 'config-names').status, 'warn');
  assert.match(byId(warn, 'config-names').message, /no \{version\}/);
  const err = await report(goodCopy('names-err', editConfig((c) => { c.names = { desktopZip: '{slug}-{nope}.zip' }; })));
  assert.deepEqual(ids(err.errors), ['config-names']);
});

// ---- 6. texts

test('contact-email: the placeholder warns, a real address is ok', async () => {
  const warn = await report(goodCopy('contact', editConfig((c) => { c.contactEmail = '<contact-email>'; })));
  assert.equal(byId(warn, 'contact-email').status, 'warn');
  assert.deepEqual(ids(warn.errors), []);
  assert.equal(byId(await report(path.join(FIX, 'good')), 'contact-email').message, 'fixture@example.com');
});

test('copyright-set and share-url-set: unset (null) or placeholder warns naming the key, a real value is ok; contact-email warns when unset too', async () => {
  const bad = await report(goodCopy('meta', editConfig((c) => { c.copyright = '<copyright>'; c.shareUrl = null; c.contactEmail = '<contact-email>'; })));
  assert.deepEqual(ids(bad.errors), []);
  for (const id of ['copyright-set', 'share-url-set', 'contact-email']) assert.equal(byId(bad, id).status, 'warn', id);
  assert.match(byId(bad, 'copyright-set').message, /copyright is still the placeholder <copyright>/);
  assert.match(byId(bad, 'share-url-set').message, /shareUrl is not set/);
  assert.match(byId(bad, 'contact-email').message, /contactEmail is still the placeholder <contact-email>/);
  const good = await report(path.join(FIX, 'good'));
  assert.equal(byId(good, 'copyright-set').message, 'Copyright 2026, Fixture Maker.');
  assert.equal(byId(good, 'share-url-set').status, 'ok');
});

test('findPlaceholders: <…>, [Insert …] and TODO, with line numbers; links in angle brackets are not placeholders', async () => {
  const text = 'Contact <your-email>.\nUpdated [Insert date].\nfine line\nTODO write this\nSee <https://x.example/privacy> or <mailto:a@b.co>\nNo TODOS here, and 1 < 2 > 0';
  assert.deepEqual(findPlaceholders(text), [
    { line: 1, text: '<your-email>' },
    { line: 2, text: '[Insert date]' },
    { line: 4, text: 'TODO' },
  ]);
  assert.deepEqual(findPlaceholders('A clean policy.'), []);
});

test('gatherContext measures free disk on os.tmpdir() (where build scratch goes), not the project folder', async () => {
  const asked = [];
  const ctx = await gatherContext({ kit, root: ROOT, cwd: ROOT, game: path.join(FIX, 'good'), freeDisk: (dir) => { asked.push(dir); return 1234; } });
  assert.deepEqual(asked, [fs.realpathSync(os.tmpdir())]);
  assert.equal(ctx.freeDiskBytes, 1234);
  assert.equal(ctx.freeDiskDir, fs.realpathSync(os.tmpdir()));
  assert.ok(!asked.includes(ROOT));
  // the real reader gives a positive number for the temp dir
  const real = await gatherContext({ kit, root: ROOT, cwd: ROOT, game: path.join(FIX, 'good') });
  assert.ok(real.freeDiskBytes === null || real.freeDiskBytes > 0);
  assert.match(run('free-disk', fineCtx({ freeDiskBytes: 3 * 1024 ** 3, freeDiskDir: '/tmp/x' })).message, /free in \/tmp\/x/);
});

test('gatherContext reads node_modules for the dev dependencies and the Node floor from package.json', async () => {
  const root = scratch('fake-root');
  fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({
    name: 'fake', version: '1.0.0', engines: { node: '>=22.3' },
    devDependencies: { present: '1.0.0', absent: '2.0.0', linked: 'file:../linked' },
  }));
  fs.mkdirSync(path.join(root, 'node_modules', 'present'), { recursive: true });
  fs.writeFileSync(path.join(root, 'node_modules', 'present', 'package.json'), '{}');
  const ctx = await gatherContext({ kit, root, cwd: root, game: path.join(FIX, 'good'), freeDisk: PLENTY });
  assert.deepEqual(ctx.depsMissing, ['absent']);            // file: links are skipped, installed ones are not missing
  assert.equal(ctx.nodeFloor, '22.3');
  assert.equal(runDoctor(ctx).results.find((r) => r.id === 'dev-deps').status, 'error');
  assert.equal(runDoctor({ ...ctx, node: '22.2.0' }).results.find((r) => r.id === 'node-version').status, 'error');
  assert.equal(runDoctor({ ...ctx, node: '22.3.0' }).results.find((r) => r.id === 'node-version').status, 'ok');
});

test('findPlaceholders: multi-line <## … > template blocks are caught, once, at their first line', async () => {
  const text = 'fine\n<## Haptics\nOn iPhone the game can play gentle haptics.\nYou can turn them off.>\nafter';
  assert.deepEqual(findPlaceholders(text), [{ line: 2, text: '<## Haptics …' }]);
  assert.deepEqual(findPlaceholders('<Two or three plain sentences:\nwhat the game is.>'), [{ line: 1, text: '<Two or three plain sentences: …' }]);
});

test('findPlaceholders: <name@host> email links, HTML tags and comments are not placeholders', async () => {
  const clean = 'Write to <jason@bakercode.org> or <https://x.example>.\nSome <b>bold</b> and <em>soft</em> text<br/>\n<a href="https://x.example">a link</a>\n<!-- a note -->\n<details><summary>more</summary></details>';
  assert.deepEqual(findPlaceholders(clean), []);
  assert.deepEqual(findPlaceholders('<contact-email> and <your name>').map((h) => h.text), ['<contact-email>', '<your name>']);
  assert.deepEqual(findPlaceholders('<name@host>').length, 0);
});

test('text-placeholders: a clean pair is ok, a missing pair is "nothing to scan"', async () => {
  assert.equal(run('text-placeholders', fineCtx()).status, 'ok');
  const none = run('text-placeholders', fineCtx({ texts: { privacy: null, about: null } }));
  assert.equal(none.status, 'ok');
  assert.match(none.message, /no texts to scan/);
  const bad = run('text-placeholders', fineCtx({ texts: { privacy: { file: 'p.txt', text: 'x\n<company name>' }, about: null } }));
  assert.equal(bad.status, 'warn');
  assert.deepEqual(bad.detail, ['p.txt line 2: <company name>']);
});

test('privacy-policy and about-text: absent files warn; two privacy files are an error', async () => {
  const dir = goodCopy('two-privacy', (d) => fs.writeFileSync(path.join(d, 'privacy-policy.md'), 'x'));
  const o = await report(dir);
  assert.equal(byId(o, 'privacy-policy').status, 'error');
  assert.match(byId(o, 'privacy-policy').message, /both privacy-policy/);
  const none = goodCopy('no-texts', (d) => { fs.mkdirSync(path.join(d, 'gone')); for (const f of ['privacy-policy.txt', 'about.md']) fs.renameSync(path.join(d, f), path.join(d, 'gone', f)); });   // moved out of the game folder, not deleted
  const o2 = await report(none);
  assert.equal(byId(o2, 'privacy-policy').status, 'warn');
  assert.equal(byId(o2, 'about-text').status, 'warn');
  assert.deepEqual(ids(o2.errors), []);
});

// ---- 7. icon

const PNG_2X2 = fs.readFileSync(path.join(FIX, 'png/rgba-2x2.png'));

test('readImage: PNG size from the IHDR (the 2 × 2 fixture, the 512 × 512 fixture), no decoding', async () => {
  assert.deepEqual(readImage('icon.png', PNG_2X2), { kind: 'png', width: 2, height: 2 });
  assert.deepEqual(readImage('ICON.PNG', fs.readFileSync(path.join(FIX, 'big-icon/icon.png'))), { kind: 'png', width: 512, height: 512 });
  const big = encodePng({ width: 1024, height: 1024, data: new Uint8Array(1024 * 1024 * 4) });
  assert.deepEqual(readImage('icon.png', big), { kind: 'png', width: 1024, height: 1024 });
  // a header with a good IHDR and nothing after it still reads: the size is all the doctor asks of it
  assert.deepEqual(readImage('icon.png', PNG_2X2.subarray(0, 33)), { kind: 'png', width: 2, height: 2 });
});

test('readImage: a .png that is not a PNG, a short file, a PNG whose first chunk is not IHDR', async () => {
  assert.match(readImage('icon.png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')).problem, /PNG signature/);
  assert.match(readImage('icon.png', Buffer.alloc(10)).problem, /PNG signature/);
  const odd = Buffer.from(PNG_2X2);
  odd.write('tEXt', 12, 'latin1');
  assert.match(readImage('icon.png', odd).problem, /not a 13-byte IHDR/);
});

test('readImage: an SVG by extension plus a root <svg> check, after a BOM, an XML declaration, comments and a doctype', async () => {
  const svg = (s) => readImage('icon.svg', Buffer.from(s));
  assert.deepEqual(svg('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), { kind: 'svg' });
  assert.deepEqual(svg('﻿<?xml version="1.0"?>\n<!-- made by hand -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "x">\n<svg viewBox="0 0 1 1"/>'), { kind: 'svg' });
  assert.match(svg('<html><svg/></html>').problem, /root element is not <svg>/);
  assert.match(svg('').problem, /root element is not <svg>/);
  assert.match(svg('<svgx/>').problem, /root element/);
  assert.match(readImage('icon.gif', Buffer.alloc(30)).problem, /not a \.png or \.svg/);
});

test('icon-format: a 1024 × 1024 PNG is ok, a 1023 × 1024 is not, an SVG is ok, an HTML page named .svg is not', async () => {
  const png = (w, h) => ({ file: 'icon.png', bytes: new Uint8Array(encodePng({ width: w, height: h, data: new Uint8Array(w * h * 4) })) });
  assert.equal(run('icon-format', fineCtx({ icon: png(1024, 1024) })).status, 'ok');
  const off = run('icon-format', fineCtx({ icon: png(1023, 1024) }));
  assert.equal(off.status, 'warn');
  assert.match(off.message, /1023 × 1024/);
  assert.equal(run('icon-format', fineCtx({ icon: { file: 'icon.svg', bytes: Buffer.from('<svg/>') } })).status, 'ok');
  assert.equal(run('icon-format', fineCtx({ icon: { file: 'icon.svg', bytes: Buffer.from('<html/>') } })).status, 'warn');
  assert.equal(run('icon-format', fineCtx()).status, 'skip');
});

test('icon-present: none is a warning that notes the fallback; a PNG beside the SVG source is the icon and is checked', async () => {
  const none = run('icon-present', fineCtx({ listing: { ...fineCtx().listing, icon: null } }));
  assert.equal(none.status, 'warn');
  assert.match(none.message, /falls back to the kit's own icon/);
  const dir = goodCopy('two-icons', (d) => fs.copyFileSync(path.join(FIX, 'big-icon/icon.png'), path.join(d, 'icon.png')));
  const both = await report(dir);
  assert.equal(byId(both, 'icon-present').status, 'ok');
  assert.equal(byId(both, 'icon-present').message, 'icon.png');
  assert.equal(byId(both, 'icon-format').status, 'warn');   // the PNG is what is checked, and this one is 512 × 512
  assert.deepEqual(ids(both.errors), []);
});

// ---- 8. pass-through

test('passthrough-limits: at the limits is ok, one past each is an error naming it', async () => {
  const mk = (n, size = 10, name = (i) => `f${i}.txt`) => Array.from({ length: n }, (_, i) => ({ file: name(i), size }));
  const lim = (files) => run('passthrough-limits', fineCtx({ files }));
  assert.equal(lim(mk(LIMITS.files)).status, 'ok');
  assert.match(lim(mk(LIMITS.files + 1)).message, /1001 files, itch allows 1000/);
  assert.equal(lim([{ file: 'big.bin', size: LIMITS.fileBytes }]).status, 'ok');
  assert.match(lim([{ file: 'big.bin', size: LIMITS.fileBytes + 1 }]).message, /big\.bin is 200 MB, itch allows 200 MB per file/);
  const three = [1, 2, 3].map((i) => ({ file: `p${i}.bin`, size: 170 * 1024 * 1024 }));
  assert.match(lim(three).message, /510 MB in all, itch allows 500 MB/);
  assert.equal(lim([{ file: 'x'.repeat(LIMITS.pathChars), size: 1 }]).status, 'ok');
  const longPath = lim([{ file: 'x'.repeat(LIMITS.pathChars + 1), size: 1 }]);
  assert.equal(longPath.status, 'error');
  assert.match(longPath.message, /241-character path, itch allows 240/);
});

test('passthrough-limits on disk: 1,001 generated files trip it and nothing else', async () => {
  const dir = goodCopy('many-files', (d) => {
    fs.mkdirSync(path.join(d, 'extras'));
    for (let i = 0; i < 1001; i++) fs.writeFileSync(path.join(d, 'extras', `f${String(i).padStart(4, '0')}.txt`), 'x');
  });
  const o = await report(dir);
  assert.deepEqual(ids(o.errors), ['passthrough-limits']);
  assert.match(byId(o, 'passthrough-limits').message, /1009 files, itch allows 1000/);
});

test('passthrough-names: capitals, spaces and non-ASCII warn, a lowercase name does not', async () => {
  const l = (passThrough) => run('passthrough-names', fineCtx({ listing: { ...fineCtx().listing, passThrough } }));
  assert.equal(l(['extras/manual.txt', 'a-b_c.1.pdf']).status, 'ok');
  const bad = l(['Manual.txt', 'my notes.txt', 'café.txt', 'ok.txt']);
  assert.equal(bad.status, 'warn');
  assert.deepEqual(bad.detail, ['Manual.txt', 'my notes.txt', 'café.txt']);
});

// ---- the report

test('renderDoctor: one line per check as `<mark>  <id>  <message>`, the listing, a summary line', async () => {
  const ctx = await gather(path.join(FIX, 'two-roms'));
  const text = renderDoctor(ctx, runDoctor(ctx));
  const lines = text.split('\n');
  for (const id of IDS) {
    assert.ok(lines.some((l) => new RegExp(`^(ok ✓|warn !|error ✗|skip -) +${id} +\\S`).test(l)), id);
  }
  assert.match(text, /^error ✗ +rom-count {13}2 \.fix files/m);
  assert.match(text, new RegExp(`^Game folder: ${path.join(FIX, 'two-roms').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\(--game\\)$`, 'm'), 'outside the working folder, the path is shown whole');
  assert.match(text, /rides along \(0\): nothing/);
  assert.match(text, /^\d+ ok, \d+ warnings?, 1 error, \d+ skipped\. Fix the errors before building\.$/m);
});

test('doctorJson: game, listing, results and a summary that adds up', async () => {
  const ctx = await gather(path.join(FIX, 'good'));
  const outcome = runDoctor(ctx);
  const j = doctorJson(ctx, outcome);
  assert.deepEqual(j.results.map((r) => r.id), IDS);
  assert.equal(j.summary.ok + j.summary.warn + j.summary.error + j.summary.skip, IDS.length);
  assert.equal(j.game.source, 'flag');
  assert.equal(j.listing.rom, 'game.fix');
  assert.doesNotThrow(() => JSON.stringify(j));
});

test('doctorReport: code 1 on an error, 0 on warnings only', async () => {
  assert.equal((await doctorReport({ kit, root: ROOT, cwd: ROOT, game: path.join(FIX, 'no-rom') })).code, 1);
  assert.equal((await doctorReport({ kit, root: ROOT, cwd: ROOT, game: path.join(FIX, 'good') })).code, 0);
  assert.equal(JSON.parse((await doctorReport({ kit, root: ROOT, cwd: ROOT, game: path.join(FIX, 'good'), json: true })).text).summary.error, 0);
});

// ---- the verbs, spawned

const nes = (...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: copy.dir, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
};

// The spawned runs read the real free disk of os.tmpdir() (a spawned CLI cannot be handed an injected number), so the
// lines below leave the free-disk row's own status alone; the counts are proven in-process with an injected disk.
test(`doctor --game example: one line per check, no warning, the folder listing`, async () => {
  const r = nes('doctor', '--game', 'example');
  assert.equal(r.err, '');
  const lines = r.out.split('\n');
  const checkLines = lines.filter((l) => /^(ok ✓|warn !|error ✗|skip -) +[a-z-]+ /.test(l));
  assert.equal(checkLines.length, IDS.length);
  assert.deepEqual(checkLines.map((l) => l.match(/^\S+ \S+ +([a-z-]+)/)[1]), IDS);
  for (const l of checkLines.filter((x) => !/ free-disk /.test(x))) assert.match(l, /^ok ✓/, l);
  assert.match(r.out, /^Game folder: example \(--game\)$/m);
  assert.match(r.out, /^ {4}rom {9}game\.fix$/m);
  assert.match(r.out, /^ {4}icon {8}icon\.svg$/m);
  assert.match(r.out, /ignored \(1\): README\.md /);
  assert.match(r.out, /\n\d+ ok, 0 warnings, [01] errors?\. /);
});

test('doctorReport on example/ with plenty of disk: 34 ok, 0 warnings, 0 errors, exit code 0, "All clear."', async () => {
  const r = await doctorReport({ kit, root: ROOT, cwd: ROOT, game: path.join(ROOT, 'example'), freeDisk: PLENTY });
  assert.equal(r.code, 0);
  assert.match(r.text, /\n34 ok, 0 warnings, 0 errors\. All clear\.\n$/);
  assert.deepEqual(JSON.parse((await doctorReport({ kit, root: ROOT, cwd: ROOT, game: path.join(ROOT, 'example'), json: true, freeDisk: PLENTY })).text).summary, { ok: 34, warn: 0, error: 0, skip: 0 });
  // too little disk: the one error, naming the temp dir it measured
  const low = await doctorReport({ kit, root: ROOT, cwd: ROOT, game: path.join(ROOT, 'example'), freeDisk: () => 100 * 1024 ** 2 });
  assert.equal(low.code, 1);
  assert.deepEqual(ids(low.outcome.errors), ['free-disk']);
  assert.match(low.text, /free-disk .*0\.1 GB free in .*a build wants at least 2 GB/);
});

test(`doctor --json --game example: parses, one result per check`, async () => {
  const r = nes('doctor', '--json', '--game', 'example');
  const j = JSON.parse(r.out);
  assert.deepEqual(j.results.map((x) => x.id), IDS);
  assert.equal(j.summary.warn, 0);
  assert.equal(j.summary.skip, 0);
  assert.equal(j.game.source, 'flag');
});

test(`doctor --game <fixture>: exit 1 when a check errors, 0 when it does not; --game=<dir> works too`, async () => {
  const bad = nes('doctor', '--game', path.join(FIX, 'dup-keys'));
  assert.equal(bad.code, 1);
  assert.match(bad.out, /^error ✗ +config-keymap /m);
  assert.match(bad.out, /Fix the errors before building\.$/m);
  const good = nes('doctor', `--game=${path.join(FIX, 'good')}`);
  assert.equal(good.code, 0);
  const none = nes('doctor', '--game', path.join(FIX, 'nope'));
  assert.equal(none.code, 1);
  assert.match(none.out, /^error ✗ +game-folder .*no such folder/m);
});

test(`doctor: bad usage exits 2 with the usage line`, async () => {
  for (const args of [['--bogus'], ['run', 'extra'], ['--game'], ['list', '--game', 'x']]) {
    const r = nes('doctor', ...args);
    assert.equal(r.code, 2, args.join(' '));
    assert.match(r.err, /^fixture-itch doctor (run|list): /);
    assert.match(r.err, /usage: fixture-itch doctor (run|list)/);
  }
});

test(`doctor list: every check, in order, with its level; --json too`, async () => {
  const r = nes('doctor', 'list');
  assert.equal(r.code, 0);
  const rows = r.out.trim().split('\n');
  assert.deepEqual(rows.map((l) => l.split(/\s+/)[1]), IDS);
  assert.match(rows[0], /^error +node-version/);
  assert.match(rows.find((l) => l.includes('privacy-policy')), /^warn +privacy-policy/);
  assert.deepEqual(JSON.parse(nes('doctor', 'list', '--json').out).map((c) => c.id), IDS);
});

test('build all: exit 1 on doctor errors, and it does not say it is going on to build', async () => {
  const r = nes('build', 'all', '--game', path.join(FIX, 'no-rom'));
  assert.equal(r.code, 1);
  assert.match(r.out, /^error ✗ +rom-count /m);
  assert.doesNotMatch(r.err, /not built yet|\[2\/7\]/);
  assert.match(r.err, /the doctor found errors, nothing was built/);
  assert.equal(nes('build', 'all', '--bogus').code, 2);
});
