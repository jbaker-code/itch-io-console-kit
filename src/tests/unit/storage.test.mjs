/**
 * storage.test.mjs — src/shell/runtime/storage.mjs, the one localStorage choke point, against fakes.
 *
 * Guards: with working storage values go through with the prefix; when merely reaching storage throws (a
 * sandboxed cross-origin iframe), when getItem/setItem throw (quota, blocked), or when there is no storage
 * object at all, every call still returns normally, mode turns 'memory', and values written in the visit
 * still read back; JSON helpers fall back on unreadable data. Nothing throws.
 *
 * Run: node --test src/tests/unit/storage.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../../shell/runtime/storage.mjs';

function fakeLocalStorage() {
  const data = new Map();
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

test('working storage: values go through under the prefix; mode stays local', () => {
  const ls = fakeLocalStorage();
  const s = createStorage({ backing: () => ls, prefix: `console-kit:game:` });
  assert.equal(s.get('x'), null);
  assert.equal(s.set('x', 'one'), true);
  assert.equal(ls.data.get(`console-kit:game:x`), 'one');
  assert.equal(s.get('x'), 'one');
  assert.equal(s.setJSON('ui:v1', { a: 1 }), true);
  assert.deepEqual(s.getJSON('ui:v1', null), { a: 1 });
  s.remove('x');
  assert.equal(ls.data.has(`console-kit:game:x`), false);
  assert.equal(s.mode, 'local');
});

test('reaching localStorage throws (third-party storage blocked in itch\'s iframe): memory, no throw', () => {
  let reads = 0;
  const s = createStorage({ backing: () => { reads++; throw new Error('SecurityError: access denied'); }, prefix: 'p:' });
  assert.equal(s.get('x'), null);
  assert.equal(s.mode, 'memory');
  assert.equal(s.set('x', 'kept'), false, 'set reports the value did not reach real storage');
  assert.equal(s.get('x'), 'kept', 'but the visit still sees it');
  assert.equal(s.setJSON('ui:v1', { b: 2 }), false);
  assert.deepEqual(s.getJSON('ui:v1', null), { b: 2 });
  s.remove('x');
  assert.equal(s.get('x'), null);
  assert.equal(reads, 1, 'gave up after the first throw');
});

test('getItem / setItem throwing (quota, Safari private mode) falls back without losing the visit\'s values', () => {
  const ls = fakeLocalStorage();
  const s = createStorage({ backing: () => ls, prefix: 'p:' });
  assert.equal(s.set('a', '1'), true);
  ls.setItem = () => { throw new Error('QuotaExceededError'); };
  assert.equal(s.set('b', '2'), false);
  assert.equal(s.mode, 'memory');
  assert.equal(s.get('a'), '1', 'written before the fall-back, still readable');
  assert.equal(s.get('b'), '2');
  const g = createStorage({ backing: () => ({ ...fakeLocalStorage(), getItem() { throw new Error('denied'); } }) });
  assert.equal(g.get('z'), null);
  assert.equal(g.mode, 'memory');
});

test('no storage object at all (undefined, or not storage-shaped) is memory mode', () => {
  for (const backing of [() => undefined, () => null, () => ({})]) {
    const s = createStorage({ backing });
    assert.equal(s.set('k', 'v'), false);
    assert.equal(s.get('k'), 'v');
    assert.equal(s.mode, 'memory');
  }
});

test('getJSON falls back on missing or unreadable data; setJSON refuses what JSON cannot hold', () => {
  const ls = fakeLocalStorage();
  ls.data.set('p:bad', '{not json');
  const s = createStorage({ backing: () => ls, prefix: 'p:' });
  assert.deepEqual(s.getJSON('bad', { d: 1 }), { d: 1 });
  assert.equal(s.getJSON('none', 'fallback'), 'fallback');
  const loop = {};
  loop.self = loop;
  assert.equal(s.setJSON('cyclic', loop), false);
  assert.equal(s.setJSON('undef', undefined), false);
  assert.equal(s.mode, 'local', 'a bad value is not a storage failure');
});
