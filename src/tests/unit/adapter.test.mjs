/**
 * adapter.test.mjs — src/emulator/adapter.mjs: validateAdapter and the shape lists. Lifted from the original kit's
 * emulator.test.mjs (the validateAdapter cases); the emulator-specific cases stay with each kit.
 * Run: node --test src/tests/unit/adapter.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAdapter, ADAPTER_METHODS, ADAPTER_CONSTANTS } from '../../emulator/adapter.mjs';

function fakeAdapter() {
  const o = Object.fromEntries(ADAPTER_METHODS.map((m) => [m, () => {}]));
  o.constants = { width: 160, height: 144, pixelAspect: { x: 1, y: 1, ratio: 1 }, fps: 60, buttons: ['a'], mappers: [0] };
  return o;
}

test('validateAdapter passes a conforming object and returns it', () => {
  const a = fakeAdapter();
  assert.equal(validateAdapter(a), a);
});

test('validateAdapter names each missing method', () => {
  for (const m of ADAPTER_METHODS) {
    const a = fakeAdapter();
    delete a[m];
    assert.throws(() => validateAdapter(a), (e) => e instanceof TypeError && e.message === `adapter: missing method ${m}()`);
  }
  const b = fakeAdapter();
  b.frame = 'not a function';
  assert.throws(() => validateAdapter(b), /missing method frame\(\)/);
});

test('validateAdapter names each missing or bad constant', () => {
  for (const c of ADAPTER_CONSTANTS) {
    const a = fakeAdapter();
    delete a.constants[c];
    assert.throws(() => validateAdapter(a), new RegExp(`missing constants\\.${c}\\b`));
  }
  const a = fakeAdapter(); delete a.constants;
  assert.throws(() => validateAdapter(a), /missing constants$/);
  const b = fakeAdapter(); b.constants.width = 0;
  assert.throws(() => validateAdapter(b), /constants\.width must be a positive number, got 0/);
  const c = fakeAdapter(); c.constants.buttons = [];
  assert.throws(() => validateAdapter(c), /constants\.buttons/);
  const d = fakeAdapter(); d.constants.mappers = ['2'];
  assert.throws(() => validateAdapter(d), /constants\.mappers/);
  assert.throws(() => validateAdapter(null), /expected an object, got null/);
});
