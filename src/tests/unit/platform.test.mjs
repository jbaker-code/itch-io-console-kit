/**
 * platform.test.mjs — src/shell/platform.mjs, the wrapper seam (L13).
 *
 * Guards: with no wrapper every feature is null and provided is false; a wrapper's functions come through
 * (called with the wrapper as `this`), anything that is not a function counts as absent; a global whose
 * getter throws reads as no wrapper; the default name is ConsoleKitPlatform.
 *
 * Run: node --test src/tests/unit/platform.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPlatform, PLATFORM_NAME, PLATFORM_FEATURES } from '../../shell/platform.mjs';

test('no wrapper: defaults, every feature null', () => {
  const p = readPlatform({ host: {} });
  assert.equal(p.provided, false);
  assert.equal(p.name, 'ConsoleKitPlatform');
  assert.equal(PLATFORM_NAME, 'ConsoleKitPlatform');
  for (const f of PLATFORM_FEATURES) assert.equal(p[f], null, f);
  assert.ok(Object.isFrozen(p));
  assert.equal(readPlatform({ host: null }).provided, false);
});

test('a wrapper\'s functions come through, bound to the wrapper; non-functions are absent', () => {
  const wrapper = { calls: [], quit() { this.calls.push('quit'); }, share: 'not a function' };
  const p = readPlatform({ host: { ConsoleKitPlatform: wrapper } });
  assert.equal(p.provided, true);
  p.quit();
  assert.deepEqual(wrapper.calls, ['quit']);
  assert.equal(p.share, null);
  assert.equal(p.openExternal, null);
});

test('a global that throws on read is no wrapper; a custom name is honoured', () => {
  const host = {};
  Object.defineProperty(host, 'ConsoleKitPlatform', { get() { throw new Error('cross-origin'); } });
  assert.equal(readPlatform({ host }).provided, false);
  const p = readPlatform({ host: { OtherPlatform: { quit: () => 'q' } }, name: 'OtherPlatform' });
  assert.equal(p.quit(), 'q');
});
