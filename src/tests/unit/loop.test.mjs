/**
 * loop.test.mjs — src/shell/runtime/loop.mjs pacing and pausing, with a fake clock and scheduler.
 *
 * Guards: at a 60.0988 fps console rate (60.0988 fps) a 60 Hz, a 120 Hz, a 144 Hz and a 50 Hz display all run about 60.1
 * emulator frames per simulated second (the carry, not the display, sets the rate); pause reasons stack and
 * the loop runs only when none is held; paused time is not owed afterwards (no fast-forward burst); nothing is
 * scheduled while paused; afterFrames gets the batch size; step(n) runs frames even while paused.
 *
 * Run: node --test src/tests/unit/loop.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLoop } from '../../shell/runtime/loop.mjs';
const FPS = 60.0988;

function rig({ maxFrames } = {}) {
  const clock = { t: 1000 };
  const queue = [];
  const log = { frames: 0, renders: 0, batches: [] };
  const loop = createLoop({
    frameMs: 1000 / FPS,
    runFrame: () => { log.frames++; },
    render: () => { log.renders++; },
    afterFrames: (n) => log.batches.push(n),
    schedule: (cb) => { queue.push(cb); return queue.length; },
    cancel: () => { queue.length = 0; },
    now: () => clock.t,
    ...(maxFrames ? { maxFrames } : {}),
  });
  // one display refresh: advance the clock, run the scheduled tick (if any)
  const refresh = (ms) => { clock.t += ms; const cb = queue.shift(); if (cb) cb(clock.t); return Boolean(cb); };
  return { loop, log, queue, clock, refresh };
}

test('pacing: 60, 120, 144 and 50 Hz displays all run the console\'s 60.0988 frames per second', () => {
  for (const hz of [60, 120, 144, 50]) {
    const { loop, log, refresh } = rig();
    loop.start();
    const seconds = 60;   // long enough that the start-up remainder is under 0.02 frames/s
    for (let i = 0; i < hz * seconds; i++) refresh(1000 / hz);
    const perSecond = log.frames / seconds;
    assert.ok(Math.abs(perSecond - FPS) < 0.03, `${hz} Hz display: ${perSecond.toFixed(3)} emulator frames/s, expected ${FPS}`);
    assert.ok(log.batches.every((n) => n >= 1 && n <= 2), `${hz} Hz: each tick runs 1 or 2 frames (${[...new Set(log.batches)]})`);
  }
});

test('pacing: a 120 Hz display runs a frame on about every other refresh, never two in a row', () => {
  const { loop, log, refresh } = rig();
  loop.start();
  const ran = [];
  for (let i = 0; i < 240; i++) { const before = log.frames; refresh(1000 / 120); ran.push(log.frames - before); }
  assert.ok(ran.every((n) => n <= 1), 'at most one frame per 120 Hz refresh');
  assert.equal(log.renders, log.frames, 'a render after every refresh that ran a frame');
});

test('pause reasons stack: the loop runs only when none is held, and schedules nothing while paused', () => {
  const { loop, log, queue, refresh } = rig();
  loop.start();
  refresh(100);
  const base = log.frames;
  loop.pause('blur');
  loop.pause('user');
  assert.equal(queue.length, 0, 'no refresh callback is pending while paused');
  assert.equal(loop.paused, true);
  assert.deepEqual(loop.reasons, ['blur', 'user']);
  assert.equal(refresh(5000), false);
  loop.resume('blur');
  assert.equal(loop.running, false, 'still paused by the user');
  assert.equal(queue.length, 0);
  loop.resume('user');
  assert.equal(loop.running, true);
  assert.equal(log.frames, base, 'no frames while paused');
  refresh(1000 / 60);
  assert.equal(log.frames, base + 1, 'one frame after resume: the 5 s paused were not owed');
});

test('resume of a reason that was never held is harmless; pause before start holds the start', () => {
  const { loop, queue } = rig();
  loop.resume('blur');
  loop.pause('hidden');
  loop.start();
  assert.equal(queue.length, 0, 'started while hidden: nothing scheduled');
  loop.resume('hidden');
  assert.equal(queue.length, 1);
  loop.stop();
  assert.equal(loop.running, false);
});

test('step(n) runs n frames, then audio and one render, even while paused', () => {
  const { loop, log } = rig();
  loop.start();
  loop.pause('hooks');
  assert.equal(loop.step(5), 5);
  assert.equal(log.frames, 5);
  assert.equal(log.renders, 1);
  assert.deepEqual(log.batches, [5]);
  assert.equal(loop.frames, 5);
  assert.equal(loop.step(0), 5);
  assert.equal(log.renders, 1, 'zero frames draws nothing');
});
