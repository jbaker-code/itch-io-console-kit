/**
 * notices.test.mjs — src/build/notices.mjs: the README.txt text and the licence-file list for each target.
 *
 * Runs against example/ (the real thing) and the `good` fixture (a game LICENSE.txt and a pass-through file in a
 * subfolder), plus hand-made listings for the rename and collision rules. Reads files, writes none.
 * Run: node --test src/tests/unit/notices.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildNotices, gameLicenceRenames, controlsLines, buildNames, kitFiles, ELECTRON_ONLY_FILES, TARGETS, SDK_NOTICE_NAME } from '../../build/notices.mjs';
import { listGameFolder, reservedFor } from '../../build/game-folder.mjs';
import { configFor } from '../../build/config.mjs';
import { findPlaceholders } from '../../build/doctor.mjs';
import { fixtureKit, FIXTURE_DIR } from '../lib/fixture-kit.mjs';
import { SDK_ROOT } from '../../kit/sdk-paths.mjs';
import { NES_PAD, NES_PLAYER1 } from '../fixtures/nes-pad.mjs';

const kit = await fixtureKit();
const ROOT = FIXTURE_DIR;
const EXAMPLE = path.join(ROOT, 'example');
const GOOD = path.join(ROOT, '../good');
const BUILD_NAMES = buildNames(kit);
const KIT_FILES = kitFiles(kit);
const RESERVED = reservedFor(kit);

function inputs(dir) {
  const listing = listGameFolder(dir, { kit });
  const { config, harnessVersion } = configFor(kit).loadConfig(dir, { harnessRoot: ROOT });
  return { root: ROOT, gameDir: dir, listing, config, harnessVersion, kit };
}
const ex = (extra = {}) => buildNotices({ ...inputs(EXAMPLE), target: 'itch', ...extra });
const flat = (t) => t.replace(/\s+/g, ' ');   // README lines are wrapped; claims are checked on the flowed text
const names = (n) => n.licenceFiles.map((f) => f.name);

test('itch on example/: the README says what it should, in the template\'s order', () => {
  const { readme } = ex();
  const heads = ['Fixture Demo v1.0.0\n===================', 'Run it', 'Version\n-------', 'Copyright\n---------', 'Built with\n----------', 'Font credit\n-----------', 'Privacy\n-------', 'Contact\n-------'];
  let at = -1;
  for (const h of heads) {
    const i = readme.indexOf(h);
    assert.ok(i > at, `"${h.split('\n')[0]}" is missing or out of order`);
    at = i;
  }
  assert.match(readme, /^1\.0\.0$/m);
  assert.match(readme, /Copyright 2026, Fixture Maker\./);
  assert.match(readme, /^fixture@example\.com$/m);
  assert.match(flat(readme), /This game was built with itch-io-fixture-kit 0\.0\.1, which is Apache-2\.0, and runs on fakecore 0\.0\.1\./);
  assert.match(flat(readme), /Their licences are in LICENSE\.txt, NOTICE\.txt, NOTICE\.console-kit\.txt and LICENSE\.fakecore\.txt, in the licenses folder next to this README\./);
  assert.match(flat(readme), /Press Start 2P is Copyright 2012 The Press Start 2P Project Authors/);
  assert.match(flat(readme), /in privacy-policy\.txt next to this README/);
  assert.match(flat(readme), /open index\.html in a browser/);
  assert.ok(readme.endsWith('\n') && !readme.includes('\r'));
});

test('itch: the controls come from the key map, and the about text\'s first paragraph is the "what it is" part', () => {
  const readme = ex().readme;
  assert.match(readme, /^Controller:\n {2}D-pad \(up, down, left, right\): ↑ ↓ ← →\n {2}A: X, B: Z, Start: Enter$/m);
  assert.ok(!/Select|undefined/.test(readme), 'the fixture has no Select: its line is left out and nothing prints undefined');
  assert.match(flat(readme), /Other keys: H controls, P pause, M sound, F fullscreen, I about/);
  assert.match(readme, /^Fixture Demo is a stand-in game for the SDK's own tests\./m);
  // a different map changes the line
  const i = inputs(EXAMPLE);
  const p1 = { ...i.config.keymap.player1, a: 'KeyK', up: 'KeyW' };
  const lines = controlsLines({ ...i.config, keymap: { ...i.config.keymap, player1: p1, player2: { ...p1, a: 'Digit1' } } }, { pad: kit.pad, buttons: kit.schema.BUTTONS });
  assert.equal(lines[0], 'Player 1:');
  assert.match(lines[1], /: W ↓ ← →$/);
  assert.match(lines[2], /^ {2}A: K, B: Z,/);
  assert.equal(lines[3], 'Player 2:');
  assert.match(lines[5], /^ {2}A: 1, /);
});

test('itch has no unsigned-app text, no Electron text and no OS section; electron has them, per OS', () => {
  const itch = ex().readme;
  for (const bad of ['UNSIGNED', 'Gatekeeper', 'SmartScreen', 'Electron', 'xattr']) assert.ok(!itch.includes(bad), `itch README mentions ${bad}`);
  const mac = buildNotices({ ...inputs(EXAMPLE), target: 'electron', os: 'mac', arch: 'arm64' }).readme;
  assert.match(mac, /^Fixture Demo \(macOS, arm64\)$/m);
  assert.match(mac, /It is UNSIGNED on purpose \(no paid Apple developer certificate\)/);
  assert.match(mac, /xattr -dr com\.apple\.quarantine "Fixture Demo\.app"/);
  assert.match(flat(mac), /LICENSE\.electron\.txt and LICENSES\.chromium\.html, in the licenses folder next to this README\./);
  assert.ok(!mac.includes('SmartScreen'));
  const win = buildNotices({ ...inputs(EXAMPLE), target: 'electron', os: 'win', arch: 'x64' }).readme;
  assert.match(win, /^Fixture Demo \(Windows, x64\)$/m);
  assert.match(win, /SmartScreen/);
  assert.match(flat(win), /in the licenses folder inside the "Fixture Demo" folder, next to the exe/);
  assert.ok(!win.includes('xattr'));
  assert.match(mac, /remembered between launches, on this computer only/);
});

test('licence files: the kit\'s five first (the SDK\'s NOTICE among them), in order, each an existing file; electron adds its own after the game\'s', () => {
  const itch = ex();
  assert.deepEqual(names(itch), ['LICENSE.txt', 'NOTICE.txt', SDK_NOTICE_NAME, 'LICENSE.fakecore.txt', 'OFL.txt']);
  for (const f of itch.licenceFiles) {
    assert.equal(f.owner, 'kit');
    assert.ok(fs.statSync(f.source).size > 100, `${f.name} source ${f.source}`);
  }
  assert.match(fs.readFileSync(itch.licenceFiles[0].source, 'utf8'), /Apache License/);
  assert.match(fs.readFileSync(itch.licenceFiles[1].source, 'utf8'), /^itch-io-fixture-kit/);
  assert.equal(itch.licenceFiles[2].source, path.join(SDK_ROOT, 'NOTICE'), 'the SDK\'s own NOTICE travels with the SDK code in every zip');
  assert.match(fs.readFileSync(itch.licenceFiles[2].source, 'utf8'), /^@jbaker-code\/itch-io-console-kit/);
  assert.match(fs.readFileSync(itch.licenceFiles[3].source, 'utf8'), /fakecore stand-in licence/);
  assert.match(fs.readFileSync(itch.licenceFiles[4].source, 'utf8'), /SIL OPEN FONT LICENSE/i);
  assert.equal(itch.licenceFiles[4].source, path.join(SDK_ROOT, 'src/assets/fonts/OFL.txt'), 'the font licence is the SDK\'s');
  const el = buildNotices({ ...inputs(GOOD), target: 'electron', os: 'mac', arch: 'x64' });
  assert.deepEqual(names(el), ['LICENSE.txt', 'NOTICE.txt', SDK_NOTICE_NAME, 'LICENSE.fakecore.txt', 'OFL.txt', 'LICENSE.game.txt', ...ELECTRON_ONLY_FILES.map((f) => f.name)]);
  assert.deepEqual(el.licenceFiles.slice(-ELECTRON_ONLY_FILES.length).map((f) => f.owner), ELECTRON_ONLY_FILES.map(() => 'electron'));
  assert.deepEqual(TARGETS, ['itch', 'electron']);
});

test('a game LICENSE.txt never collides with the kit\'s: it ships as LICENSE.game.txt, and is not also passed through', () => {
  const n = buildNotices({ ...inputs(GOOD), target: 'itch' });
  const game = n.licenceFiles.find((f) => f.owner === 'game');
  assert.equal(game.name, 'LICENSE.game.txt');
  assert.equal(game.source, path.join(GOOD, 'LICENSE.txt'));
  assert.equal(new Set(names(n).map((x) => x.toLowerCase())).size, names(n).length, 'every name in the zip is unique');
  assert.deepEqual(n.passThrough, [{ name: 'extras/manual.txt', source: path.join(GOOD, 'extras/manual.txt') }]);
  assert.deepEqual(n.collisions, []);
  assert.match(flat(n.readme), /The game's own licence is in LICENSE\.game\.txt, in the licenses folder next to this README\./);
  // the kit's LICENSE.txt is still the kit's text
  assert.match(fs.readFileSync(n.licenceFiles[0].source, 'utf8'), /Apache License/);
  // example/ has no game licence: nothing renamed, no line about it
  assert.ok(!ex().readme.includes("game's own licence"));
});

test('gameLicenceRenames: .md keeps its extension, several licence files each get their own name, subfolders and other files are left', () => {
  assert.deepEqual(gameLicenceRenames(['LICENSE', 'a.txt']), [{ from: 'LICENSE', to: 'LICENSE.game.txt' }]);
  assert.deepEqual(gameLicenceRenames(['licence.MD']), [{ from: 'licence.MD', to: 'LICENSE.game.md' }]);
  assert.deepEqual(gameLicenceRenames(['COPYING', 'LICENSE.txt']), [
    { from: 'COPYING', to: 'LICENSE.game.copying.txt' }, { from: 'LICENSE.txt', to: 'LICENSE.game.license.txt' },
  ]);
  assert.deepEqual(gameLicenceRenames(['docs/LICENSE', 'licenses.txt', 'LICENSE-ofl.txt']), []);
  assert.deepEqual(gameLicenceRenames(undefined), []);
});

test('collisions: a pass-through file with a name the build writes is reported, never shipped under that name', () => {
  const i = inputs(GOOD);
  const n = buildNotices({ ...i, listing: { ...i.listing, passThrough: ['NOTICE.txt', 'notice.TXT', 'ofl.txt', 'ok.txt'] }, target: 'itch' });
  assert.deepEqual(n.collisions, ['NOTICE.txt', 'notice.TXT', 'ofl.txt']);
  assert.deepEqual(n.passThrough.map((f) => f.name), ['ok.txt']);
});

test('the names the build writes and the names the game folder refuses are one list (but LICENSE.txt, which is renamed instead)', () => {
  assert.deepEqual([...RESERVED].sort(), BUILD_NAMES.filter((n) => n !== 'LICENSE.txt').sort());
  assert.ok(BUILD_NAMES.includes('LICENSE.txt') && KIT_FILES.every((f) => BUILD_NAMES.includes(f.name)));
});

test('optional parts: no share URL, no section; a share URL, a privacy URL, a build date and an AI statement each appear only when given', () => {
  const base = ex({ aiStatement: null }).readme;
  assert.ok(!base.includes('Get the game') && !base.includes('(built ') && !base.includes('How this was made') && !base.includes('Privacy policy: http'));
  const i = inputs(EXAMPLE);
  const full = buildNotices({
    ...i, config: { ...i.config, shareUrl: 'https://x.itch.io/sq', privacyUrl: 'https://x.example/privacy' },
    target: 'itch', builtOn: '2026-12-01', aiStatement: 'Made with help from an AI.',
  }).readme;
  assert.match(full, /^1\.0\.0 \(built 2026-12-01\)$/m);
  assert.match(full, /Get the game\n-+\nLatest version and updates: https:\/\/x\.itch\.io\/sq/);
  assert.match(full, /Privacy policy: https:\/\/x\.example\/privacy/);
  assert.match(full, /How this was made\n-+\nMade with help from an AI\./);
});

test('with no aiStatement given, the README carries the kit paragraph (kit.texts.aiStatement) and then the game\'s own (and the same text for both targets)', () => {
  const st = flat(ex().readme).match(/How this was made --+ (.*?)( [A-Z][a-z]+ -{3,}|$)/);
  assert.ok(st, 'a "How this was made" section');
  assert.match(st[1], /^Parts of this kit were written with the help of an AI model and reviewed by its author\. /);
  assert.ok(flat(ex().readme).includes(flat(buildNotices({ ...inputs(EXAMPLE), target: 'electron', os: 'win', arch: 'x64' }).readme.match(/How this was made\n-+\n([\s\S]*?)\n*$/)[1])));
});

test('the same inputs give byte-identical output; the text has no template placeholder and no line over 90 characters', () => {
  for (const [dir, target, extra] of [[EXAMPLE, 'itch', {}], [EXAMPLE, 'electron', { os: 'mac', arch: 'arm64' }], [GOOD, 'electron', { os: 'win', arch: 'x64' }]]) {
    const a = buildNotices({ ...inputs(dir), target, ...extra });
    const b = buildNotices({ ...inputs(dir), target, ...extra });
    assert.equal(a.readme, b.readme);
    assert.deepEqual(a.licenceFiles, b.licenceFiles);
    assert.deepEqual(findPlaceholders(a.readme), [], `${path.basename(dir)} ${target}`);
    for (const line of a.readme.split('\n')) assert.ok(line.length <= 90, `long line: ${line}`);
  }
});

test('bad calls throw: an unknown target, electron without an OS or an arch', () => {
  assert.throws(() => buildNotices({ ...inputs(EXAMPLE), target: 'web' }), /unknown target "web"/);
  assert.throws(() => buildNotices({ ...inputs(EXAMPLE), target: 'electron' }), /needs os/);
  assert.throws(() => buildNotices({ ...inputs(EXAMPLE), target: 'electron', os: 'linux', arch: 'x64' }), /needs os/);
  assert.throws(() => buildNotices({ ...inputs(EXAMPLE), target: 'electron', os: 'mac' }), /needs os/);
});

test('the licence data is the about screen\'s: the same emulator name and version appear in both', async () => {
  const { collectTexts } = await import('../../build/shell-texts.mjs');
  const i = inputs(EXAMPLE);
  const emulator = collectTexts(i).licences.find((l) => l.id === 'fakecore').name;
  assert.equal(emulator, 'fakecore 0.0.1');
  assert.match(ex().notices, new RegExp(emulator.replace(/\./g, '\\.')));
});

test('controlsLines: a console with no Select leaves that button out, and the NES pad data still prints the original line (nothing hard-wired)', () => {
  const buttons = kit.schema.BUTTONS;
  const km = { player1: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'KeyX', b: 'KeyZ', start: 'Enter' }, player2: null };
  const lines = controlsLines({ keymap: km }, { pad: kit.pad, buttons });
  assert.deepEqual(lines.slice(0, 3), ['Controller:', '  D-pad (up, down, left, right): ↑ ↓ ← →', '  A: X, B: Z, Start: Enter']);
  assert.ok(lines.every((l) => !l.includes('undefined') && !l.includes('Select')));
  const nes = controlsLines({ keymap: { player1: NES_PLAYER1, player2: null } }, { pad: NES_PAD, buttons: ['up', 'down', 'left', 'right', 'a', 'b', 'select', 'start'] });
  assert.equal(nes[2], '  A: X, B: Z, Start: Enter, Select: R Shift');
  // a player 1 map missing a button the console has is not drawn as a half line
  assert.deepEqual(controlsLines({ keymap: { player1: { up: 'ArrowUp' } } }, { pad: kit.pad, buttons }), []);
});

test('the SDK\'s NOTICE ships in every zip under its own name, and the game folder may not use that name', () => {
  assert.ok(BUILD_NAMES.includes(SDK_NOTICE_NAME));
  assert.ok(RESERVED.includes(SDK_NOTICE_NAME));
  const i = inputs(GOOD);
  for (const target of [{ target: 'itch' }, { target: 'electron', os: 'win', arch: 'x64' }]) {
    const n = buildNotices({ ...i, ...target });
    assert.ok(n.licenceFiles.some((f) => f.name === SDK_NOTICE_NAME && f.source === path.join(SDK_ROOT, 'NOTICE')));
  }
  const n = buildNotices({ ...i, listing: { ...i.listing, passThrough: [SDK_NOTICE_NAME] }, target: 'itch' });
  assert.deepEqual(n.collisions, [SDK_NOTICE_NAME]);
});

// ---- M4: unset / placeholder metadata is left out; M9: the credits switches hide text, never licence files

const PLACEHOLDERS = { copyright: '<copyright>', shareUrl: 'https://<itch-user>.itch.io/<game>', contactEmail: '<contact-email>', privacyUrl: '<privacy-url>' };
const withConfig = (extra, dir = EXAMPLE, more = {}) => { const i = inputs(dir); return buildNotices({ ...i, config: { ...i.config, ...extra }, target: 'itch', ...more }); };

for (const [label, unset] of [['placeholder strings', PLACEHOLDERS], ['null', { copyright: null, shareUrl: null, contactEmail: null, privacyUrl: null }]]) {
  test(`M4 (${label}): unset metadata is left out of the README, with no heading for it and no "<...>" left`, () => {
    const { readme } = withConfig(unset);
    for (const head of ['Copyright', 'Get the game', 'Contact']) assert.doesNotMatch(readme, new RegExp(`^${head}\\n-+$`, 'm'), head);
    assert.doesNotMatch(readme, /Privacy policy: |No copyright|No privacy policy came/);
    assert.deepEqual(findPlaceholders(readme), []);
    assert.doesNotMatch(readme, /<[a-z-]+>/);
    assert.match(readme, /^Privacy\n-+$/m, 'the privacy section still has its first sentence');
  });
}

test('M4: with no privacy policy in the game folder, the false "The about screen inside the game says the same." sentence is gone', () => {
  const i = inputs(EXAMPLE);
  const noPolicy = buildNotices({ ...i, listing: { ...i.listing, privacy: null }, target: 'itch' }).readme;
  assert.doesNotMatch(noPolicy, /about screen inside the game says the same/);
  assert.doesNotMatch(noPolicy, /The full policy is on the about screen/);
  assert.match(noPolicy, /This game collects nothing/);
  assert.match(ex().readme, /The full policy is on the about screen inside the game, and in privacy-policy\.txt/, 'a game that has a policy still points at it');
});

test('M9: credits.kit/emulator/claude all true is today\'s README byte for byte', () => {
  assert.equal(withConfig({ credits: { kit: true, emulator: true, claude: true } }).readme, ex().readme);
  assert.equal(withConfig({ credits: undefined }).readme, ex().readme);
});

test('M9: credits.claude=false drops "How this was made"; credits.kit=false drops the kit sentence; both off keep the licence pointer', () => {
  const off = (credits) => withConfig({ credits: { kit: true, emulator: true, claude: true, ...credits } });
  assert.doesNotMatch(off({ claude: false }).readme, /How this was made|written with the help of an AI/);
  const noKit = off({ kit: false });
  assert.doesNotMatch(flat(noKit.readme), /built with itch-io-fixture-kit/);
  assert.match(flat(noKit.readme), /This game runs on fakecore 0\.0\.1\. Their licences are in LICENSE\.txt/);
  const none = off({ kit: false, emulator: false, claude: false });
  assert.doesNotMatch(flat(none.readme), /itch-io-fixture-kit \d|runs on|How this was made/);
  assert.match(flat(none.readme), /The licences are in LICENSE\.txt, NOTICE\.txt, NOTICE\.console-kit\.txt and LICENSE\.fakecore\.txt, in the licenses folder next to this README\./);
});

test('M9: every licence file still ships with all three credits off (itch and electron), NOTICE.console-kit.txt and the emulator licence included', () => {
  for (const [target, extra] of [['itch', {}], ['electron', { os: 'mac', arch: 'arm64' }]]) {
    const i = inputs(EXAMPLE);
    const base = buildNotices({ ...i, target, ...extra });
    const off = buildNotices({ ...i, config: { ...i.config, credits: { kit: false, emulator: false, claude: false } }, target, ...extra });
    assert.deepEqual(off.licenceFiles, base.licenceFiles, target);
    for (const n of [SDK_NOTICE_NAME, 'LICENSE.txt', 'NOTICE.txt', 'LICENSE.fakecore.txt', 'OFL.txt']) assert.ok(names(off).includes(n), `${target}: ${n}`);
  }
});

test('M9: collectTexts and the about screen: credits.claude=false hides the AI paragraph, credits.kit=false the "Built with" line, and every licence expander stays', async () => {
  const { collectTexts } = await import('../../build/shell-texts.mjs');
  const { renderAbout } = await import('../../shell/screens/about-screen.mjs');
  const i = inputs(EXAMPLE);
  const page = (credits) => {
    const config = { ...i.config, credits, harness: { version: '0.0.1', name: 'itch-io-fixture-kit', repoUrl: 'https://example.invalid/itch-io-fixture-kit' } };
    const texts = collectTexts({ ...i, config });
    return { texts, html: renderAbout({ config, texts }) };
  };
  const on = page({ kit: true, emulator: true, claude: true });
  assert.ok(on.texts.ai && on.html.includes('How this was made') && on.html.includes('Built with'));
  const off = page({ kit: false, emulator: false, claude: false });
  assert.equal(off.texts.ai, null);
  assert.ok(!off.html.includes('How this was made') && !off.html.includes('about-ai') && !off.html.includes('Built with'));
  assert.deepEqual(off.texts.licences, on.texts.licences, 'the licence list is never gated');
  const ids = (html) => [...html.matchAll(/data-licence="([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids(off.html), ids(on.html));
  assert.ok(ids(off.html).includes('fakecore') && ids(off.html).includes('sdk'));
});

test('GAP-2: a kit with the split pair gets each half under its own credit flag; without the pair the combined sentence behaves as before', () => {
  const split = { ...kit, texts: { ...kit.texts, licenceSentenceKit: ({ harnessVersion }) => `KITHALF ${harnessVersion}.`, licenceSentenceEmulator: ({ emulatorLabel }) => `EMUHALF ${emulatorLabel}.` } };
  const run = (k, credits) => flat(buildNotices({ ...inputs(EXAMPLE), kit: k, config: { ...inputs(EXAMPLE).config, credits: { kit: true, emulator: true, claude: true, ...credits } }, target: 'itch' }).readme);
  assert.match(run(split, {}), /KITHALF \S+\. EMUHALF fakecore 0\.0\.1\./, 'both on: both halves');
  const kitOnly = run(split, { emulator: false });
  assert.match(kitOnly, /KITHALF/); assert.doesNotMatch(kitOnly, /EMUHALF/);
  const emuOnly = run(split, { kit: false });
  assert.match(emuOnly, /EMUHALF fakecore 0\.0\.1\./); assert.doesNotMatch(emuOnly, /KITHALF/);
  assert.doesNotMatch(run(split, { kit: false, emulator: false }), /KITHALF|EMUHALF/);
  assert.match(run(split, { kit: false, emulator: false }), /The licences are in /, 'the licence pointer stays');
  assert.match(run(kit, { kit: false }), /This game runs on fakecore 0\.0\.1\./, 'no pair: the neutral emulator line as before');
  assert.match(run(kit, {}), /built with itch-io-fixture-kit/, 'no pair: the combined sentence as before');
});
