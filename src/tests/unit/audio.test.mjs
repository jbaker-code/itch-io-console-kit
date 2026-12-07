/**
 * audio.test.mjs — src/shell/runtime/audio.mjs in plain Node, with a fake AudioContext.
 *
 * Guards: the resampler's output count follows the rate ratio (48000 → 44100, → 48000, → 96000) across
 * chunks of any size, and it interpolates (a ramp stays a ramp, no click at chunk joins); the ring drops the
 * oldest samples on overrun and fills silence on underrun; createAudio does nothing before start(), starts
 * once, sizes the ring to cap latency, resamples to the context's rate, plays silence while paused (and
 * forgets what was buffered), and survives a browser with no Web Audio. The high-pass removes an emulator's DC offset
 * (a constant level decays to silence, the first sample does not click, a 440 Hz square keeps its swing); the
 * gain multiplies and clamps to -1…1, 0 is silent.
 *
 * Run: node --test src/tests/unit/audio.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createResampler, createRing, createHighPass, createAudio } from '../../shell/runtime/audio.mjs';

const ramp = (n, from = 0) => Float32Array.from({ length: n }, (_, i) => (from + i) / 10000);

test('resampler: output count follows the rate ratio over many chunks of odd sizes', () => {
  for (const [from, to] of [[48000, 44100], [48000, 48000], [48000, 96000], [44100, 48000]]) {
    const r = createResampler({ from, to });
    let inCount = 0;
    let outCount = 0;
    const sizes = [799, 798, 1, 0, 1024, 37, 800];
    for (let round = 0; round < 20; round++) {
      for (const n of sizes) {
        const chunk = new Float32Array(n).fill(0.5);
        const out = r.process(chunk, chunk);
        inCount += n;
        outCount += out.left.length;
        assert.equal(out.left.length, out.right.length);
      }
    }
    const expected = (inCount * to) / from;
    assert.ok(Math.abs(outCount - expected) <= 1, `${from} → ${to}: ${inCount} in gave ${outCount} out, expected ${expected.toFixed(1)}`);
  }
});

test('resampler: a ramp stays a ramp across chunk joins (interpolation, no click)', () => {
  const r = createResampler({ from: 48000, to: 44100 });
  const out = [];
  let at = 0;
  for (const n of [100, 7, 250, 1, 300]) {
    const chunk = ramp(n, at);
    at += n;
    out.push(...r.process(chunk, chunk).left);
  }
  const step = (48000 / 44100) / 10000;
  for (let i = 1; i < out.length; i++) {
    assert.ok(Math.abs(out[i] - out[i - 1] - step) < 1e-6, `sample ${i}: step ${out[i] - out[i - 1]}, expected ${step}`);
  }
  assert.ok(Math.abs(out[0] - 0) < 1e-9, 'the first output is the first input sample');
});

test('resampler: refuses a zero rate', () => {
  assert.throws(() => createResampler({ from: 0, to: 48000 }), /sample rates must be positive/);
});

test('ring: overrun drops the oldest samples, underrun fills silence and counts', () => {
  const ring = createRing(4);
  ring.push(Float32Array.of(1, 2, 3, 4, 5, 6), Float32Array.of(-1, -2, -3, -4, -5, -6));
  assert.equal(ring.size, 4);
  assert.equal(ring.dropped, 2, 'two oldest dropped');
  const l = new Float32Array(6);
  const r = new Float32Array(6).fill(9);
  assert.equal(ring.pull(l, r), 4);
  assert.deepEqual([...l], [3, 4, 5, 6, 0, 0], 'newest kept in order, then silence');
  assert.deepEqual([...r], [-3, -4, -5, -6, 0, 0]);
  assert.equal(ring.underruns, 1);
  assert.equal(ring.size, 0);
  assert.throws(() => createRing(0), /positive integer/);
});

// A fake AudioContext: records the processor node, lets the test pull output blocks.
function fakeContext({ sampleRate = 44100 } = {}) {
  const made = { node: null, resumed: 0, connected: false };
  const ctx = {
    sampleRate,
    destination: {},
    resume() { made.resumed++; return Promise.resolve(); },
    createScriptProcessor(size, inputs, outputs) {
      made.node = { size, inputs, outputs, onaudioprocess: null, connect(dest) { made.connected = dest === ctx.destination; } };
      return made.node;
    },
  };
  const pullBlock = (n = made.node.size) => {
    const ch = [new Float32Array(n).fill(7), new Float32Array(n).fill(7)];
    made.node.onaudioprocess({ outputBuffer: { numberOfChannels: 2, getChannelData: (i) => ch[i] } });
    return ch;
  };
  return { ctx, made, pullBlock };
}

const tone = (n, v = 0.25) => ({ left: new Float32Array(n).fill(v), right: new Float32Array(n).fill(-v), sampleRate: 48000 });

test('createAudio: idle until start(); feed before start is dropped; start makes one context, once', () => {
  const f = fakeContext();
  let contexts = 0;
  const audio = createAudio({ createContext: () => { contexts++; return f.ctx; } });
  assert.equal(audio.state, 'idle');
  audio.feed(tone(800));
  assert.equal(audio.stats().fed, 0);
  assert.equal(contexts, 0, 'no AudioContext before the gesture');
  assert.equal(audio.start(), 'running');
  assert.equal(audio.start(), 'running');
  assert.equal(contexts, 1);
  assert.equal(f.made.resumed, 1);
  assert.equal(f.made.connected, true);
  assert.equal(f.made.node.outputs, 2);
});

test('createAudio: resamples to the context rate and plays the samples, then silence on underrun', () => {
  const f = fakeContext({ sampleRate: 44100 });
  const audio = createAudio({ createContext: () => f.ctx, bufferSize: 512, highPassHz: 0 });
  audio.start();
  audio.feed(tone(800));                         // 800 at 48 kHz → 735 at 44.1 kHz
  const s = audio.stats();
  assert.equal(s.contextRate, 44100);
  assert.equal(s.sourceRate, 48000);
  assert.ok(Math.abs(s.fed - 735) <= 1, `fed ${s.fed}`);
  const [l, r] = f.pullBlock(512);
  assert.ok(l.every((v) => Math.abs(v - 0.25) < 1e-6) && r.every((v) => Math.abs(v + 0.25) < 1e-6), 'a full block of the tone');
  const [l2] = f.pullBlock(512);
  assert.ok(l2.slice(0, s.fed - 512).every((v) => Math.abs(v - 0.25) < 1e-6), 'the rest of the tone');
  assert.ok(l2.slice(s.fed - 512).every((v) => v === 0), 'then silence, not stale data');
  const after = audio.stats(true);
  assert.equal(after.underruns, 1);
  assert.equal(after.peak, 0.25);
  assert.equal(after.played, s.fed);
  assert.equal(audio.stats().peak, 0, 'stats(true) reset the peak');
});

test('createAudio: latency is capped, the oldest samples dropped on overrun', () => {
  const f = fakeContext({ sampleRate: 48000 });
  const audio = createAudio({ createContext: () => f.ctx, bufferSize: 1024, maxLatencyMs: 100, highPassHz: 0 });
  audio.start();
  const cap = audio.stats().capacity;
  assert.equal(cap, 4800, '100 ms at 48 kHz');
  for (let i = 0; i < 10; i++) audio.feed({ ...tone(800), left: new Float32Array(800).fill(i / 10), right: new Float32Array(800).fill(i / 10) });
  const s = audio.stats();
  assert.equal(s.buffered, cap);
  assert.ok(s.dropped >= 8000 - cap - 1, `dropped ${s.dropped}`);
  const [l] = f.pullBlock(1024);
  assert.ok(l[0] >= 0.3, `the first sample played is recent (${l[0]}), not the oldest (0)`);
});

test('createAudio: paused output is silence and the buffer is emptied; unpaused plays new samples', () => {
  const f = fakeContext({ sampleRate: 48000 });
  const audio = createAudio({ createContext: () => f.ctx, bufferSize: 256, highPassHz: 0 });
  audio.start();
  audio.feed(tone(1000));
  audio.setPaused(true);
  const underrunsBefore = audio.stats().underruns;
  const [l] = f.pullBlock(256);
  assert.ok(l.every((v) => v === 0), 'silence while paused');
  assert.equal(audio.stats().underruns, underrunsBefore, 'paused silence is deliberate, not counted as an underrun');
  assert.equal(audio.stats().callbacks, 1, 'the output still asked');
  assert.equal(audio.stats().buffered, 0, 'buffer dropped on pause');
  audio.feed(tone(1000));
  assert.equal(audio.stats().buffered, 0, 'feeding while paused adds nothing');
  audio.setPaused(false);
  audio.feed(tone(300));
  const [l2] = f.pullBlock(256);
  assert.ok(l2.every((v) => Math.abs(v - 0.25) < 1e-6), 'sound again after resume');
});

test('createAudio: no Web Audio, or a context that breaks, leaves the game running silently', () => {
  const none = createAudio({ createContext: () => { throw new Error('no AudioContext'); } });
  assert.equal(none.start(), 'unsupported');
  none.feed(tone(100));
  none.setPaused(true);
  assert.equal(none.stats().state, 'unsupported');
  const broken = createAudio({ createContext: () => ({ sampleRate: 48000, createScriptProcessor() { throw new Error('gone'); } }) });
  assert.equal(broken.start(), 'failed');
  broken.feed(tone(100));
  assert.equal(broken.stats().fed, 0);
});

// ── the DC blocker and the gain (phase T2-03) ──

const square = (n, hz, lo, hi, rate = 48000) => Float32Array.from({ length: n }, (_, i) => (Math.floor((i * hz * 2) / rate) % 2 ? lo : hi));

test('createHighPass: a constant level comes out as silence from the first sample, a decaying offset barely registers', () => {
  const hp = createHighPass({ rate: 48000 });
  const l = new Float32Array(4800).fill(-0.76);
  const r = new Float32Array(4800).fill(-0.76);
  hp.process(l, r);
  assert.equal(l[0], 0, 'the first sample is the starting level, so no click');
  assert.ok(l.every((v) => Math.abs(v) < 1e-6), 'a constant offset is removed');
  // an emulator's start-up: -0.76 decaying to 0 over about 30 frames (0.5 s)
  const hp2 = createHighPass({ rate: 48000 });
  const decay = Float32Array.from({ length: 24000 }, (_, i) => -0.76 * Math.exp(-i / 4800));
  const copy = Float32Array.from(decay);
  hp2.process(decay, copy);
  const peak = Math.max(...decay.map(Math.abs));
  assert.ok(peak < 0.02, `the decaying offset peaks at ${peak} after the filter, not 0.76`);
});

test('createHighPass: a 440 Hz square from -0.03 to 0.05 keeps its swing, centred on zero', () => {
  const hp = createHighPass({ rate: 48000 });
  const l = square(48000, 440, -0.03, 0.05);
  const r = Float32Array.from(l);
  hp.process(l, r);
  const tail = l.slice(24000);
  const max = Math.max(...tail);
  const min = Math.min(...tail);
  assert.ok(max > 0.035 && min < -0.035, `swing kept: ${min} … ${max}`);
  const mean = tail.reduce((a, b) => a + b, 0) / tail.length;
  assert.ok(Math.abs(mean) < 0.002, `centred (mean ${mean})`);
  assert.throws(() => createHighPass({ rate: 0 }), /sample rate must be positive/);
});

test('createAudio: volume multiplies and clamps, 0 is silent, setVolume changes it from then on', () => {
  const f = fakeContext({ sampleRate: 48000 });
  const audio = createAudio({ createContext: () => f.ctx, bufferSize: 256, highPassHz: 0, volume: 4 });
  audio.start();
  audio.feed(tone(256, 0.1));
  let [l, r] = f.pullBlock(256);
  assert.ok(l.every((v) => Math.abs(v - 0.4) < 1e-6) && r.every((v) => Math.abs(v + 0.4) < 1e-6), 'four times louder');
  audio.feed(tone(256, 0.5));
  [l, r] = f.pullBlock(256);
  assert.ok(l.every((v) => v === 1) && r.every((v) => v === -1), 'clamped to -1…1');
  assert.equal(audio.setVolume(0), 0);
  audio.feed(tone(256, 0.5));
  [l] = f.pullBlock(256);
  assert.ok(l.every((v) => v === 0), 'volume 0 is silent');
  assert.equal(audio.setVolume(-1), 0, 'a bad volume is ignored');
  assert.equal(audio.setVolume(Number.NaN), 0);
  assert.equal(audio.stats().volume, 0);
});

test('createAudio: with the default high-pass, the probe-like square plays at volume 4 well above 0.1', () => {
  const f = fakeContext({ sampleRate: 48000 });
  const audio = createAudio({ createContext: () => f.ctx, bufferSize: 1024, volume: 4 });
  audio.start();
  for (let i = 0; i < 20; i++) {
    const l = square(800, 440, -0.03, 0.05);
    audio.feed({ left: l, right: Float32Array.from(l), sampleRate: 48000 });
    f.pullBlock(800);
  }
  const s = audio.stats();
  assert.ok(s.peak > 0.12 && s.peak <= 1, `peak ${s.peak}`);
});

test('createAudio: the high-pass is on by default, so an emulator\'s start-up offset never reaches the speakers at full gain', () => {
  const f = fakeContext({ sampleRate: 48000 });
  const audio = createAudio({ createContext: () => f.ctx, bufferSize: 800, volume: 4 });
  audio.start();
  for (let i = 0; i < 10; i++) {
    audio.feed({ left: new Float32Array(800).fill(-0.76), right: new Float32Array(800).fill(-0.76), sampleRate: 48000 });
    f.pullBlock(800);
  }
  const s = audio.stats();
  assert.ok(s.peak < 0.01, `a constant -0.76 offset played at peak ${s.peak}, not clipped to 1`);
});
