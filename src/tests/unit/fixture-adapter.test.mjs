/**
 * fixture-adapter.test.mjs — the fixture console's fake core: it conforms to the adapter contract, and is
 * deterministic, input-driven and audible enough for the SDK's tests to lean on it.
 * Run: node --test src/tests/unit/fixture-adapter.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createAdapter, WIDTH, HEIGHT, BUTTONS } from '../fixtures/console/src/emulator/fixture-adapter.mjs';
import { validateAdapter } from '../../emulator/adapter.mjs';

const rom = (cart = 1, flags = 0, seed = 7) => new Uint8Array([0x46, 0x49, 0x58, 0x54, cart, flags, seed, 1, 2, 3]);
const hash = (a) => crypto.createHash('sha256').update(Buffer.from(a.pixels())).digest('hex');
function run(frames, { presses = [], r = rom() } = {}) {
  const a = createAdapter();
  a.load(r);
  for (let i = 0; i < frames; i++) {
    for (const [f, name, down] of presses) if (f === i) a.button(1, name, down);
    a.frame();
  }
  return a;
}

test('it conforms to the adapter contract and its constants are the fixture facts', () => {
  const a = validateAdapter(createAdapter());
  assert.deepEqual({ ...a.constants, pixelAspect: undefined, buttons: undefined, mappers: undefined }, { width: 96, height: 64, pixelAspect: undefined, fps: 50, buttons: undefined, mappers: undefined });
  assert.deepEqual([...a.constants.buttons], ['up', 'down', 'left', 'right', 'a', 'b', 'start']);
  assert.deepEqual([...a.constants.mappers], [1, 2, 3]);
  assert.equal(a.constants.pixelAspect.ratio, 1);
  assert.ok(Object.isFrozen(a.constants));
});

test('two runs agree to the byte; a different seed does not', () => {
  assert.equal(hash(run(30)), hash(run(30)));
  assert.notEqual(hash(run(30)), hash(run(30, { r: rom(1, 0, 9) })));
});

test('the title is never one colour and it moves; Start switches to play; the d-pad moves the square', () => {
  const a = run(10);
  const px = a.pixels();
  const colours = new Set();
  for (let i = 0; i < px.length; i += 4) colours.add((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]);
  assert.ok(colours.size > 1);
  assert.notEqual(hash(run(8)), hash(run(12)), 'the stripes shift every 4 frames');
  const title = hash(run(20));
  const played = hash(run(20, { presses: [[5, 'start', true], [8, 'start', false]] }));
  assert.notEqual(title, played);
  const moved = hash(run(30, { presses: [[5, 'start', true], [8, 'start', false], [10, 'right', true], [20, 'right', false]] }));
  assert.notEqual(played, moved);
});

test('audio: 960 samples a frame at 48 kHz, centred, ±0.25; the tone toggles on A', () => {
  const a = createAdapter(); a.load(rom());
  a.frame();
  const s = a.audioSamples();
  assert.equal(s.left.length, 960);
  assert.equal(s.sampleRate, 48000);
  assert.equal(Math.max(...s.left), 0.25); assert.equal(Math.min(...s.left), -0.25);
  const mean = s.left.reduce((x, y) => x + y, 0) / s.left.length;
  assert.ok(Math.abs(mean) < 0.01, `centred, mean ${mean}`);
  assert.equal(a.audioSamples().left.length, 0, 'drained');
  const zc = (arr) => { let n = 0; for (let i = 1; i < arr.length; i++) if (arr[i] !== arr[i - 1]) n++; return n; };
  a.button(1, 'start', true); a.frame(); a.button(1, 'start', false); a.audioSamples();
  a.frame(); const low = zc(a.audioSamples().left);
  a.button(1, 'a', true); a.frame(); a.button(1, 'a', false);
  const high = zc(a.audioSamples().left);
  assert.ok(high > low * 1.7, `880 Hz has about twice the edges of 440 Hz: ${low} vs ${high}`);
});

test('undrained audio is capped at maxBufferedSamples', () => {
  const a = createAdapter({ maxBufferedSamples: 1000 }); a.load(rom());
  for (let i = 0; i < 10; i++) a.frame();
  assert.equal(a.audioSamples().left.length, 1000);
});

test('button(): only player 1, only the seven names', () => {
  const a = createAdapter();
  assert.throws(() => a.button(2, 'a', true), RangeError);
  assert.throws(() => a.button(1, 'select', true), /unknown button "select"/);
  for (const b of BUTTONS) a.button(1, b, false);
});

test('load() refuses a bad header and an unsupported cart type; frame() and reset() need a ROM', () => {
  const a = createAdapter();
  assert.throws(() => a.frame(), /no ROM loaded/);
  assert.throws(() => a.reset(), /no ROM loaded/);
  assert.throws(() => a.load(new Uint8Array(20)), /not a FIXT file/);
  assert.throws(() => a.load(rom(9)), /cart type 9 is not supported/);
  assert.throws(() => a.load([1, 2]), TypeError);
});

test('flag bit 0 crashes on frame 5 and keeps crashing until reset; bit 1 keeps the picture black', () => {
  const a = createAdapter(); a.load(rom(1, 1));
  for (let i = 0; i < 4; i++) a.frame();
  assert.throws(() => a.frame(), /crashed on frame 5/);
  assert.throws(() => a.frame(), /stays crashed/);
  a.reset(); a.frame();
  const flat = run(10, { r: rom(1, 2) }).pixels();
  for (let i = 0; i < flat.length; i += 4) assert.deepEqual([flat[i], flat[i + 1], flat[i + 2]], [0, 0, 0]);
});

test('pixels(out) fills the buffer given; black before the first frame; two instances do not share state', () => {
  const a = createAdapter(); a.load(rom());
  const blank = a.pixels();
  assert.ok(blank.every((v, i) => (i % 4 === 3 ? v === 255 : v === 0)));
  a.frame();
  const out = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  assert.equal(a.pixels(out), out);
  assert.deepEqual(out, a.pixels());
  const b = createAdapter(); b.load(rom());
  assert.notDeepEqual(b.pixels(), a.pixels());
});

test('the async variant returns a promise only when delayMs is given', async () => {
  const sync = createAdapter();
  assert.equal(typeof sync.then, 'undefined');
  const p = createAdapter({ delayMs: 5 });
  assert.equal(typeof p.then, 'function');
  const a = await p;
  validateAdapter(a);
});

test('assets: the adapter reads a binary and a script asset when the reader has them', () => {
  globalThis.__fixtureGlue = 42;
  try {
    const assets = { has: (n) => n === 'fixture.bin' || n === 'fixture-glue', bytes: () => new Uint8Array([1, 2, 3]) };
    const a = createAdapter({ assets });
    assert.deepEqual(a.assetsSeen, { binary: [1, 2, 3], script: 42 });
    assert.deepEqual(createAdapter().assetsSeen, { binary: null, script: null });
  } finally { delete globalThis.__fixtureGlue; }
});
