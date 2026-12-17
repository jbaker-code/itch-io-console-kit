/**
 * define-kit.test.mjs — src/kit/define-kit.mjs: the manifest shape check, every KitError path, the defaults, and
 * SDK_REQUIRED_KEYS against the fixture schema.
 * Run: node --test src/tests/unit/define-kit.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defineKit, KitError, SDK_REQUIRED_KEYS, SCHEMA_EXPORTS, ROM_EXPORTS } from '../../kit/define-kit.mjs';
import spec from '../fixtures/console/src/kit.mjs';

const clone = (patch = {}) => ({ ...spec, ...patch });
const problems = (patch) => { try { defineKit(clone(patch)); return []; } catch (e) { assert.ok(e instanceof KitError, String(e)); return e.problems; } };

test('the fixture manifest is valid; the kit is frozen and carries the defaults', () => {
  const kit = defineKit(spec);
  assert.ok(Object.isFrozen(kit) && Object.isFrozen(kit.shell) && Object.isFrozen(kit.emulator));
  assert.equal(kit.command, 'fixture-itch', 'command defaults to <id>-itch');
  assert.deepEqual(kit.shell.assets, []);
  assert.equal(kit.shell.fallbackIcon, null);
  assert.deepEqual(kit.itch, { scenes: {}, titleFrame: null });
  assert.equal(kit.vendor, null);
});

test('every violation is listed, not just the first', () => {
  const p = problems({ id: 'Bad Id', name: '', root: 'relative/path', romExtensions: ['nes'], createAdapter: 7 });
  assert.equal(p.length, 5, p.join(' | '));
  assert.match(p.join('\n'), /id must match/);
  assert.match(p.join('\n'), /name must be a non-empty string/);
  assert.match(p.join('\n'), /root must be an absolute path/);
  assert.match(p.join('\n'), /romExtensions must be a non-empty array/);
  assert.match(p.join('\n'), /createAdapter must be a function/);
});

test('a non-object manifest is refused', () => {
  assert.throws(() => defineKit(null), (e) => e instanceof KitError && /must be an object/.test(e.message));
  assert.throws(() => defineKit([]), KitError);
});

test('schema: a missing export and a missing SDK-read key are named', () => {
  const { KEY_INDEX, ...rest } = spec.schema;
  assert.match(problems({ schema: { ...rest } }).join('\n'), /schema is missing exports: KEY_INDEX/);
  const thin = { ...spec.schema, KEY_INDEX: Object.fromEntries(Object.entries(spec.schema.KEY_INDEX).filter(([k]) => k !== 'shell.volume' && k !== 'desktop.appId')) };
  assert.match(problems({ schema: thin }).join('\n'), /KEY_INDEX is missing keys the SDK reads by name: shell\.volume, desktop\.appId/);
});

test('every SDK_REQUIRED_KEYS entry exists in the fixture schema (and the list has no duplicates)', () => {
  for (const k of SDK_REQUIRED_KEYS) assert.ok(Object.hasOwn(spec.schema.KEY_INDEX, k), k);
  assert.equal(new Set(SDK_REQUIRED_KEYS).size, SDK_REQUIRED_KEYS.length);
  assert.ok(SCHEMA_EXPORTS.length === 13 && ROM_EXPORTS.length === 9);
});

test('rom: each missing member is named, and the types are checked', () => {
  for (const name of ROM_EXPORTS) {
    const { [name]: _gone, ...rest } = spec.rom;
    assert.match(problems({ rom: rest }).join('\n'), new RegExp(`rom is missing exports: ${name}`), name);
  }
  assert.match(problems({ rom: { ...spec.rom, variantWord: '' } }).join('\n'), /rom\.variantWord must be a non-empty string/);
  assert.match(problems({ rom: { ...spec.rom, readHeader: 1 } }).join('\n'), /rom\.readHeader must be a function/);
});

test('display: size, aspects table and defaultAspect', () => {
  assert.match(problems({ display: { ...spec.display, width: 0 } }).join('\n'), /display\.width/);
  assert.match(problems({ display: { ...spec.display, aspects: {} } }).join('\n'), /display\.aspects/);
  assert.match(problems({ display: { ...spec.display, aspects: { a: -1 } } }).join('\n'), /display\.aspects/);
  assert.match(problems({ display: { ...spec.display, defaultAspect: 'nope' } }).join('\n'), /defaultAspect must be a key/);
  assert.match(problems({ display: undefined }).join('\n'), /display must be/);
});

test('pad: every field is checked', () => {
  assert.match(problems({ pad: { ...spec.pad, className: '' } }).join('\n'), /pad\.className/);
  assert.match(problems({ pad: { ...spec.pad, leads: [[1, 2]] } }).join('\n'), /pad\.leads/);
  assert.match(problems({ pad: { ...spec.pad, keys: [{ button: 'a', x: 1, y: 1, anchor: 'left' }] } }).join('\n'), /pad\.keys/);
  assert.match(problems({ pad: { ...spec.pad, names: {} } }).join('\n'), /pad\.names/);
  assert.match(problems({ pad: { ...spec.pad, colors: { light: '#fff' } } }).join('\n'), /pad\.colors/);
  assert.match(problems({ pad: null }).join('\n'), /pad must be/);
});

test('emulator, texts, shell, vendor and itch are checked', () => {
  assert.match(problems({ emulator: { ...spec.emulator, licenceName: '' } }).join('\n'), /emulator\.licenceName/);
  assert.match(problems({ texts: { ...spec.texts, licenceSentence: 'x' } }).join('\n'), /texts\.licenceSentence must be a function/);
  assert.match(problems({ texts: { ...spec.texts, licenceCommentIntro: 'x' } }).join('\n'), /licenceCommentIntro/);
  assert.match(problems({ shell: { ...spec.shell, entry: '' } }).join('\n'), /shell\.entry/);
  assert.match(problems({ shell: { ...spec.shell, assets: [{ name: 'Bad Name', file: 'x', kind: 'binary' }] } }).join('\n'), /shell\.assets/);
  assert.match(problems({ shell: { ...spec.shell, assets: [{ name: 'ok', file: 'x', kind: 'wasm' }] } }).join('\n'), /shell\.assets/);
  assert.match(problems({ vendor: 'x' }).join('\n'), /vendor must be null/);
  assert.match(problems({ itch: { scenes: [] } }).join('\n'), /itch must be/);
  for (const bad of [0, 1.5, -3, '500', NaN]) assert.match(problems({ itch: { titleFrame: bad } }).join('\n'), /itch\.titleFrame must be a whole number of at least 1/, `titleFrame ${String(bad)} is refused`);
  assert.deepEqual(problems({ itch: { titleFrame: 500 } }), [], 'a good titleFrame passes');
  assert.equal(defineKit(clone({ itch: { titleFrame: 500 } })).itch.titleFrame, 500);
  assert.deepEqual(problems({ shell: { ...spec.shell, assets: [{ name: 'a.bin', file: 'x', kind: 'binary' }, { name: 'glue', file: 'y', kind: 'script' }] } }), []);
});

test('an explicit command is kept; a bad one is refused', () => {
  assert.equal(defineKit(clone({ command: 'fx-itch' })).command, 'fx-itch');
  assert.match(problems({ command: 'Bad Command' }).join('\n'), /command, when given/);
});

test('shell.storagePrefix: defaults to console-kit, the fixture overrides it, and a bad one is refused', () => {
  const { storagePrefix: _drop, ...shellNoPrefix } = spec.shell;
  assert.equal(defineKit({ ...spec, shell: shellNoPrefix }).shell.storagePrefix, 'console-kit');
  const k = defineKit(spec);
  assert.equal(k.shell.storagePrefix, 'fixture-itch');
  assert.throws(() => defineKit({ ...spec, shell: { ...spec.shell, storagePrefix: 'a b:' } }), (e) => e instanceof KitError && /storagePrefix/.test(e.message));
  assert.throws(() => defineKit({ ...spec, shell: { ...spec.shell, storagePrefix: 5 } }), (e) => e instanceof KitError && /storagePrefix/.test(e.message));
});

test('GAP-6: romCheck.presses accepts null (the SDK default schedule) and still refuses a number', () => {
  assert.deepEqual(problems({ romCheck: { presses: null } }), []);
  assert.equal(defineKit(clone({ romCheck: { presses: null } })).romCheck.presses, null);
  assert.match(problems({ romCheck: { presses: 5 } }).join('\n'), /presses\?: .*string \| null/);
});

test('GAP-2: texts.licenceSentenceKit + licenceSentenceEmulator are optional as a pair; licenceSentence is required only without them', () => {
  const kitHalf = ({ harnessVersion }) => `kit ${harnessVersion}`;
  const emuHalf = ({ emulatorLabel }) => `emu ${emulatorLabel}`;
  const { licenceSentence, ...noCombined } = spec.texts;
  assert.deepEqual(problems({ texts: spec.texts }), [], 'combined only is still valid');
  assert.deepEqual(problems({ texts: { ...spec.texts, licenceSentenceKit: kitHalf, licenceSentenceEmulator: emuHalf } }), [], 'combined plus pair is valid');
  assert.deepEqual(problems({ texts: { ...noCombined, licenceSentenceKit: kitHalf, licenceSentenceEmulator: emuHalf } }), [], 'pair alone is valid');
  assert.match(problems({ texts: noCombined }).join('\n'), /texts\.licenceSentence must be a function/, 'neither is refused');
  assert.match(problems({ texts: { ...spec.texts, licenceSentenceKit: kitHalf } }).join('\n'), /must be given together/);
  assert.match(problems({ texts: { ...spec.texts, licenceSentenceEmulator: emuHalf } }).join('\n'), /must be given together/);
  assert.match(problems({ texts: { ...spec.texts, licenceSentenceKit: 'x', licenceSentenceEmulator: emuHalf } }).join('\n'), /must be functions/);
});
