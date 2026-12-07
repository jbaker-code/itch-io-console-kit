/**
 * boot.test.mjs — src/shell/boot.mjs (seam 3a) against a fake window and document: the adapter factory arrives as an
 * argument, a synchronous adapter boots in the same tick as the call, an asynchronous one (a promise from createAdapter or
 * from load()) boots after it resolves, a bad adapter or a failing load is shown in #console-kit-error and logged (boot
 * itself never throws), the storage prefix, the default theme and the first aspect are used when the config has none, and
 * the asset reader reaches createAdapter.
 * Run: node --test src/tests/unit/boot.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boot } from '../../shell/boot.mjs';
import { createAdapter as fixtureAdapter } from '../fixtures/console/src/emulator/fixture-adapter.mjs';
import { DISPLAY, PAD } from '../fixtures/console/src/console.mjs';

const ROM = Buffer.from([0x46, 0x49, 0x58, 0x54, 1, 0, 7, 1, 2, 3]).toString('base64');

function fakeWindow({ config = {}, blocks = {} } = {}) {
  const frames = [];
  const els = new Map();
  const el = (id, extra = {}) => {
    const handlers = {};
    const e = { id, hidden: false, textContent: '', innerHTML: '', dataset: {}, style: {}, classList: { add() {}, remove() {}, contains: () => false, toggle() {} },
      addEventListener: (t, f) => { (handlers[t] ??= []).push(f); }, removeEventListener() {}, querySelector: () => el(null), querySelectorAll: () => [], contains: () => false, closest: () => null, focus() {}, ...extra };
    if (id) els.set(id, e);
    return e;
  };
  const cfg = { slug: 'fx', title: 'Fx', features: {}, keymap: { player1: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', a: 'KeyX', b: 'KeyZ', start: 'Enter' }, overlay: 'KeyH', fullscreen: 'KeyF', about: 'KeyI', pause: 'KeyP', volume: 'KeyM' }, harness: { version: '1' }, ...config };
  el('console-kit-config', { textContent: JSON.stringify(cfg) });
  el('console-kit-rom', { textContent: ROM });
  el('console-kit-screen', { width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) });
  for (const id of ['console-kit-stage', 'console-kit-start', 'console-kit-overlay', 'console-kit-about', 'console-kit-toast', 'console-kit-error']) el(id);
  for (const [id, textContent] of Object.entries(blocks)) el(id, { textContent, getAttribute: (k) => (k === 'data-encoding' ? 'base64' : null) });
  const listeners = {};
  const store = new Map();
  const document = { hidden: false, getElementById: (id) => els.get(id) ?? null, querySelectorAll: () => [...els.values()].filter((e) => e.id.startsWith('console-kit-asset-')), documentElement: { style: { setProperty() {} } }, addEventListener() {}, removeEventListener() {}, activeElement: null };
  const win = { document, innerWidth: 800, innerHeight: 600, addEventListener: (t, f) => { (listeners[t] ??= []).push(f); }, removeEventListener() {}, requestAnimationFrame: (cb) => { frames.push(cb); return frames.length; }, cancelAnimationFrame() {}, setTimeout: () => 1, clearTimeout() {},
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } };
  return { win, els, store, frames };
}
const base = () => ({ aspects: DISPLAY.aspects, pad: PAD, defaultTheme: 'fixture' });
const quiet = async (fn) => { const real = console.error; const seen = []; console.error = (...a) => seen.push(a); try { return { result: await fn(), seen }; } finally { console.error = real; } };

test('a synchronous adapter boots in the same tick: the hooks exist as soon as boot() returns its promise', async () => {
  const w = fakeWindow();
  const p = boot({ ...base(), createAdapter: () => fixtureAdapter(), win: w.win });
  assert.equal(typeof w.win.__consoleKit, 'object', 'no await needed');
  assert.equal(w.win.__consoleKit.screen().name, 'start');
  await p;
  assert.equal(w.els.get('console-kit-error').textContent, '', 'no failure shown');
});

test('an asynchronous factory (a promise from createAdapter) boots after it resolves, not before', async () => {
  const w = fakeWindow();
  const p = boot({ ...base(), createAdapter: () => fixtureAdapter({ delayMs: 5 }), win: w.win });
  assert.equal(w.win.__consoleKit, undefined, 'nothing yet');
  await p;
  assert.equal(w.win.__consoleKit.screen().name, 'start');
  assert.equal(w.win.__consoleKit.screen().width, 96);
});

test('an asynchronous load() is awaited too', async () => {
  const w = fakeWindow();
  let loaded = null;
  await boot({ ...base(), createAdapter: () => { const a = fixtureAdapter(); const load = a.load.bind(a); a.load = (bytes) => new Promise((r) => setTimeout(() => { load(bytes); loaded = true; r(); }, 5)); return a; }, win: w.win });
  assert.equal(loaded, true);
  assert.equal(w.win.__consoleKit.screen().name, 'start');
});

test('createAdapter receives the asset reader; storage uses the prefix and slug; the theme and aspect fall back to the kit\'s', async () => {
  const w = fakeWindow({ blocks: { 'console-kit-asset-blob.bin': Buffer.from([1, 2, 3]).toString('base64') } });
  let seen = null;
  await boot({ ...base(), storagePrefix: 'legacy-prefix', createAdapter: ({ assets }) => { seen = { has: assets.has('blob.bin'), no: assets.has('nope'), bytes: [...assets.bytes('blob.bin')], names: assets.names() }; return fixtureAdapter(); }, win: w.win });
  assert.deepEqual(seen, { has: true, no: false, bytes: [1, 2, 3], names: ['blob.bin'] });
  assert.ok(w.store.has('legacy-prefix:fx:ui:v1'), [...w.store.keys()].join());
  assert.equal(w.els.get('console-kit-stage').dataset.theme, 'fixture', 'no shell.theme in the config: the default');
  assert.equal(w.win.__consoleKit.screen().aspect, '3:2', 'no display.aspect: the first key of the aspects table');
  const w2 = fakeWindow();
  await boot({ ...base(), createAdapter: () => fixtureAdapter(), win: w2.win });
  assert.ok(w2.store.has('console-kit:fx:ui:v1'), 'default prefix');
});

test('a failure is shown in #console-kit-error and logged, and boot() does not throw: a missing adapter member, a bad ROM, a factory that throws, no factory', async () => {
  for (const [label, createAdapter, match] of [
    ['bad adapter', () => ({}), /adapter: missing method load\(\)/],
    ['a throwing factory', () => { throw new Error('no core here'); }, /no core here/],
    ['a rejecting factory', () => Promise.reject(new Error('wasm failed')), /wasm failed/],
    ['a bad ROM', () => { const a = fixtureAdapter(); a.load = () => { throw new Error('not a ROM'); }; return a; }, /not a ROM/],
    ['no factory', undefined, /createAdapter is required/],
  ]) {
    const w = fakeWindow();
    const { seen } = await quiet(() => boot({ ...base(), createAdapter, win: w.win }));
    const box = w.els.get('console-kit-error');
    assert.equal(box.hidden, false, label);
    assert.match(box.textContent, new RegExp(`^The game could not start: .*${match.source}`), label);
    assert.equal(seen.length, 1, `${label}: logged once`);
    assert.equal(w.win.__consoleKit, undefined, `${label}: no hooks`);
  }
});

test('an unknown display.aspect in the config is a shown boot failure naming the allowed ones', async () => {
  const w = fakeWindow({ config: { display: { aspect: '9:9', scaling: 'integer' } } });
  await quiet(() => boot({ ...base(), createAdapter: () => fixtureAdapter(), win: w.win }));
  assert.match(w.els.get('console-kit-error').textContent, /display\.aspect must be one of 3:2, 16:9, got "9:9"/);
});
