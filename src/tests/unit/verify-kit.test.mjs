/**
 * verify-kit.test.mjs — src/kit/verify-kit.mjs: the fixture kit is sound, and each kind of unsoundness is named.
 * Run: node --test src/tests/unit/verify-kit.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyKit } from '../../kit/verify-kit.mjs';
import { fixtureKit } from '../lib/fixture-kit.mjs';

test('verifyKit(fixtureKit) returns no problems', async () => {
  assert.deepEqual(await verifyKit(await fixtureKit()), []);
});

test('each kind of mismatch is named', async () => {
  const kit = await fixtureKit();
  const make = (patch) => ({ ...kit, ...patch });
  assert.match((await verifyKit(make({ display: { ...kit.display, width: 100 } }))).join('\n'), /display is 100x64 but the adapter draws 96x64/);
  assert.match((await verifyKit(make({ pad: { ...kit.pad, keys: [...kit.pad.keys, { button: 'select', x: 1, y: 1, anchor: 'middle' }] } }))).join('\n'), /pad\.keys names button "select"/);
  assert.match((await verifyKit(make({ pad: { ...kit.pad, names: { ...kit.pad.names, select: 'Select' } } }))).join('\n'), /pad\.names names button "select"/);
  assert.match((await verifyKit(make({ schema: { ...kit.schema, BUTTONS: ['a'] } }))).join('\n'), /schema\.BUTTONS/);
  assert.match((await verifyKit(make({ rom: { ...kit.rom, supportedVariants: () => [1] } }))).join('\n'), /supportedVariants\(\)/);
  assert.match((await verifyKit(make({ shell: { ...kit.shell, styleDirs: ['nope'] } }))).join('\n'), /styleDirs entry nope does not exist/);
  assert.match((await verifyKit(make({ shell: { ...kit.shell, entry: 'nope.mjs' } }))).join('\n'), /shell\.entry nope\.mjs does not exist/);
  assert.match((await verifyKit(make({ createAdapter: () => ({}) }))).join('\n'), /createAdapter\(\): adapter: missing method/);
});

test('an async createAdapter is awaited', async () => {
  const kit = await fixtureKit();
  assert.deepEqual(await verifyKit({ ...kit, createAdapter: async () => kit.createAdapter() }), []);
});

test('GAP-3: pad.touch, init and init.icon are checked when present, and a valid set passes', async () => {
  const kit = await fixtureKit();
  const make = (patch) => ({ ...kit, ...patch });
  const touch = (t) => make({ pad: { ...kit.pad, touch: t } });
  const first = kit.pad.keys[0].button;
  assert.deepEqual(await verifyKit(touch({ dpad: [first], actions: [first], center: [] })), [], 'a valid pad.touch passes');
  assert.match((await verifyKit(touch('x'))).join('\n'), /pad\.touch must be an object/);
  assert.match((await verifyKit(touch({ dpad: 'a' }))).join('\n'), /pad\.touch\.dpad must be an array/);
  assert.match((await verifyKit(touch({ actions: ['select'] }))).join('\n'), /pad\.touch\.actions names button "select"/);
  assert.match((await verifyKit(make({ init: { ...kit.init, icon: 'nowhere/icon.svg' } }))).join('\n'), /init\.icon nowhere\/icon\.svg does not exist/);
  assert.match((await verifyKit(make({ init: { ...kit.init, icon: 'example/readme.txt' } }))).join('\n'), /init\.icon must be a path to a \.png or \.svg/);
  assert.match((await verifyKit(make({ init: { ...kit.init, about: 5 } }))).join('\n'), /init\.about must be a string or null/);
  assert.match((await verifyKit(make({ init: 'x' }))).join('\n'), /init must be an object/);
  assert.deepEqual(await verifyKit(make({ init: { about: null, privacy: null, icon: null } })), [], 'nulls pass');
});

test('GAP-3: a green kit with a REAL pad.touch (every adapter button, in all three groups) and the init.icon the kit really ships', async () => {
  const kit = await fixtureKit();
  const adapter = await kit.createAdapter();
  const buttons = [...adapter.constants.buttons];
  assert.ok(buttons.length > 2, 'the adapter has buttons to name');
  const real = { ...kit, pad: { ...kit.pad, touch: { dpad: buttons.slice(0, 2), actions: buttons.slice(2), center: [buttons[0]] } } };
  assert.deepEqual(await verifyKit(real), [], 'real button names pass');
  assert.ok(real.init.icon && /\.(svg|png)$/.test(real.init.icon), 'the fixture init carries a real icon path');
  assert.deepEqual(await verifyKit({ ...real, pad: { ...real.pad, touch: { ...real.pad.touch, center: [`${buttons[0]}-x`] } } }).then((p) => p.length), 1, 'one wrong name in center is one problem');
});
