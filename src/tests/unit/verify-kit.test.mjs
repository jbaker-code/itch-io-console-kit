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
