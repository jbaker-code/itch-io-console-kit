/**
 * fixture-adapter.mjs — a deterministic fake console core for the SDK's own tests. It is not an emulator.
 *
 * createAdapter({ assets, delayMs, sampleRate = 48000, maxBufferedSamples = sampleRate } = {})
 *   → an adapter (src/emulator/adapter.mjs in the SDK), or a Promise of one when `delayMs` is given (the async
 *   path the shell must support, for WebAssembly cores that need asynchronous set-up).
 *   `assets` (optional) is the SDK's asset reader; when the kit ships the fixture asset pair, the adapter reads
 *   it and exposes what it found as `adapter.assetsSeen` (so a test can prove both kinds arrived).
 *
 * The game: the title is horizontal stripes that shift every 4 frames (never one colour). Pressing `start`
 * moves to 'play': a 6 x 6 square at (x, y) over a checker, moved by the d-pad each frame while held; `a`
 * toggles the tone (440 Hz, or 880 Hz). Audio: a centred ±0.25 square wave, 960 samples per frame at 48 kHz.
 * Everything is a pure function of (seed, scene, frame, x, y, tone), so two runs agree to the byte.
 * ROM flags (see rom.mjs): bit 0 throws on frame 5, bit 1 keeps the picture flat black, bit 2 holds the title still and
 * ignores Start until frame SLOW_START_FRAMES (a title screen that is not yet ready, like a real game's logo and fade-in).
 */

import { readHeader } from '../build/rom.mjs';

export { createAdapter, BUTTONS, WIDTH, HEIGHT, FPS };

const WIDTH = 96;
const HEIGHT = 64;
const FPS = 50;
const BUTTONS = Object.freeze(['up', 'down', 'left', 'right', 'a', 'b', 'start']);
const MAPPERS = Object.freeze([1, 2, 3]);
const SLOW_START_FRAMES = 400;

function createAdapter({ assets, delayMs, sampleRate = 48000, maxBufferedSamples = sampleRate } = {}) {
  if (!(Number.isInteger(maxBufferedSamples) && maxBufferedSamples > 0)) throw new RangeError(`maxBufferedSamples must be a positive integer, got ${maxBufferedSamples}`);
  const make = () => build({ assets, sampleRate, maxBufferedSamples });
  if (delayMs === undefined) return make();
  return new Promise((resolve) => setTimeout(() => resolve(make()), delayMs));
}

function build({ assets, sampleRate, maxBufferedSamples }) {
  const constants = Object.freeze({
    width: WIDTH, height: HEIGHT,
    pixelAspect: Object.freeze({ x: 1, y: 1, ratio: 1 }),
    fps: FPS, buttons: BUTTONS, mappers: MAPPERS,
  });
  const perFrame = Math.round(sampleRate / FPS);
  const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const ringL = new Float32Array(maxBufferedSamples);
  const ringR = new Float32Array(maxBufferedSamples);
  let head = 0, count = 0;

  let rom = null;
  let header = null;
  let frameNo = 0, scene = 'title', x = 0, y = 0, tone = false, crashed = false, phase = 0;
  const held = new Set();
  let aPrev = false;
  let drawn = false;

  const assetsSeen = { binary: null, script: null };
  if (assets) {
    if (assets.has('fixture.bin')) assetsSeen.binary = Array.from(assets.bytes('fixture.bin'));
    if (assets.has('fixture-glue')) assetsSeen.script = globalThis.__fixtureGlue ?? null;
  }

  // when the kit's assets arrive, they tint the picture, so a test can see from the pixels that both kinds got here
  const tint = (assetsSeen.binary?.[0] ?? 0) + (assetsSeen.script ?? 0);
  const clearAudio = () => { head = 0; count = 0; };
  function power() {
    frameNo = 0; scene = 'title'; x = 20; y = 20; tone = false; crashed = false; phase = 0;
    held.clear(); aPrev = false; drawn = false; clearAudio();
    rgba.fill(0); for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  }

  function paint() {
    const seed = header.seed;
    if (header.flags & 2) { rgba.fill(0); for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255; return; }
    for (let py = 0; py < HEIGHT; py++) {
      for (let px = 0; px < WIDTH; px++) {
        let r, g, b;
        if (scene === 'title') {
          const band = (Math.floor(py / 8) + (header.flags & 4 ? 0 : Math.floor(frameNo / 4))) % 4;
          r = 40 + band * 50 + (seed & 15); g = 30 + band * 20; b = (120 + band * 30 + tint) & 255;
        } else {
          const checker = ((px >> 3) + (py >> 3)) & 1;
          r = checker ? 30 : 60; g = checker ? 60 : 30; b = 90 + (seed & 15);
          if (px >= x && px < x + 6 && py >= y && py < y + 6) { r = tone ? 250 : 240; g = tone ? 100 : 220; b = 40; }
        }
        const i = (py * WIDTH + px) * 4;
        rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255;
      }
    }
  }

  function pushAudio() {
    const hz = tone ? 880 : 440;
    for (let n = 0; n < perFrame; n++) {
      const v = (Math.floor(phase * hz * 2) & 1) ? 0.25 : -0.25;
      phase += 1 / sampleRate;
      const at = (head + count) % maxBufferedSamples;
      ringL[at] = v; ringR[at] = v;
      if (count < maxBufferedSamples) count++; else head = (head + 1) % maxBufferedSamples;
    }
    phase %= 1;
  }

  return {
    constants,
    assetsSeen,

    load(bytes) {
      if (!(bytes instanceof Uint8Array)) throw new TypeError('load(bytes): expected a Uint8Array of the .fix file');
      const h = readHeader(bytes);
      if (!MAPPERS.includes(h.cartType)) throw new Error(`cart type ${h.cartType} is not supported by the fixture core`);
      rom = bytes.slice(); header = h;
      power();
    },
    reset() { if (!rom) throw new Error('reset(): no ROM loaded'); power(); },
    frame() {
      if (!rom) throw new Error('frame(): no ROM loaded');
      if (crashed) throw new Error('the fixture core crashed and stays crashed until load() or reset()');
      frameNo++;
      if (header.flags & 1 && frameNo === 5) { crashed = true; throw new Error('the fixture core crashed on frame 5 (ROM flag bit 0)'); }
      if (held.has('start') && scene === 'title' && !(header.flags & 4 && frameNo < SLOW_START_FRAMES)) scene = 'play';
      if (scene === 'play') {
        if (held.has('left')) x = Math.max(0, x - 1);
        if (held.has('right')) x = Math.min(WIDTH - 6, x + 1);
        if (held.has('up')) y = Math.max(0, y - 1);
        if (held.has('down')) y = Math.min(HEIGHT - 6, y + 1);
        const a = held.has('a');
        if (a && !aPrev) tone = !tone;
        aPrev = a;
      }
      paint(); drawn = true;
      pushAudio();
    },
    pixels(out) {
      const dst = out instanceof Uint8ClampedArray && out.length === rgba.length ? out : rgba;
      if (!drawn) { for (let i = 0; i < dst.length; i += 4) { dst[i] = 0; dst[i + 1] = 0; dst[i + 2] = 0; dst[i + 3] = 255; } return dst; }
      if (dst !== rgba) dst.set(rgba);
      return dst;
    },
    audioSamples() {
      const left = new Float32Array(count), right = new Float32Array(count);
      for (let i = 0; i < count; i++) { const at = (head + i) % maxBufferedSamples; left[i] = ringL[at]; right[i] = ringR[at]; }
      head = 0; count = 0;
      return { left, right, sampleRate };
    },
    button(player, name, down) {
      if (player !== 1) throw new RangeError(`button(): player must be 1, got ${JSON.stringify(player)}`);
      if (!BUTTONS.includes(name)) throw new RangeError(`button(): unknown button ${JSON.stringify(name)}, expected one of ${BUTTONS.join(', ')}`);
      if (down) held.add(name); else held.delete(name);
    },
  };
}
