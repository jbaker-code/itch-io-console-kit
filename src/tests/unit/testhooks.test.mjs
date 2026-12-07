/**
 * testhooks.test.mjs — src/shell/testhooks.mjs, the window.__consoleKit surface, against a tiny fake adapter.
 *
 * Guards: the hooks are a frozen object with exactly the documented members; creating them does nothing
 * (inert until called); advanceFrame holds the live loop and steps the emulator; press/release go to the
 * adapter and a Start press changes the fake console's picture (frame hash) where no press leaves it;
 * frameHash is the adapter frame's FNV-1a; screen() and audioStats() pass through.
 *
 * Run: node --test src/tests/unit/testhooks.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestHooks, frameHashOf } from '../../shell/testhooks.mjs';
import { createLoop } from '../../shell/runtime/loop.mjs';

// A tiny in-file fake console: the picture is flat until Start is pressed, then it changes every frame.
function fakeAdapter() {
  const pixels = new Uint8ClampedArray(4 * 4 * 4).fill(255);
  let frames = 0, started = false;
  return {
    load() {},
    frame() { frames++; if (started) { pixels[0] = frames % 251; } },
    pixels: () => pixels,
    button(player, name, down) { if (name === 'start' && down) started = true; },
  };
}

function rig() {
  const adapter = fakeAdapter();
  adapter.load(new Uint8Array(1));
  const calls = [];
  const loop = createLoop({ frameMs: 1000 / 60, runFrame: () => adapter.frame(), render: () => calls.push('render'), schedule: () => 1, cancel: () => {}, now: () => 0 });
  const audio = { stats: (reset) => ({ peak: 0.5, reset }) };
  const hooks = createTestHooks({ adapter, audio, loop, setButton: (p, n, d) => { calls.push(`${p}:${n}:${d}`); adapter.button(p, n, d); }, readScreen: () => ({ name: 'game', frames: loop.frames }) });
  return { adapter, loop, hooks, calls };
}

test('the documented members, frozen, inert until called', () => {
  const { hooks, calls, loop } = rig();
  assert.deepEqual(Object.keys(hooks).sort(), ['advanceFrame', 'audioStats', 'frameHash', 'press', 'release', 'resume', 'screen', 'startGame']);
  assert.ok(Object.isFrozen(hooks));
  assert.deepEqual(calls, [], 'creating the hooks did nothing');
  assert.equal(loop.frames, 0);
});

test('advanceFrame holds the live loop and steps; resume releases it', () => {
  const { hooks, loop } = rig();
  loop.start();
  assert.equal(hooks.advanceFrame(3), 3);
  assert.deepEqual(loop.reasons, ['hooks']);
  assert.equal(hooks.advanceFrame(), 4);
  hooks.resume();
  assert.equal(loop.paused, false);
  assert.deepEqual(hooks.screen(), { name: 'game', frames: 4 });
  assert.deepEqual(hooks.audioStats(true), { peak: 0.5, reset: true });
});

test('a Start press through the hooks changes the title screen; without it the screen stays put', () => {
  const still = rig();
  still.hooks.advanceFrame(500);
  const titleHash = still.hooks.frameHash();
  still.hooks.advanceFrame(60);
  assert.equal(still.hooks.frameHash(), titleHash, 'the title screen is still from frame 500 to 560 with no input');

  const pressed = rig();
  pressed.hooks.advanceFrame(500);
  assert.equal(pressed.hooks.frameHash(), titleHash, 'same ROM, same frame, same hash');
  pressed.hooks.press('start');
  pressed.hooks.advanceFrame(6);
  pressed.hooks.release('start');
  pressed.hooks.advanceFrame(54);
  assert.notEqual(pressed.hooks.frameHash(), titleHash, 'Start moved the game on');
  assert.deepEqual(pressed.calls.filter((c) => c.includes('start')), ['1:start:true', '1:start:false']);
});

test('frameHash is FNV-1a over the RGB of the adapter\'s frame', () => {
  const { hooks, adapter } = rig();
  hooks.advanceFrame(10);
  assert.equal(hooks.frameHash(), frameHashOf(adapter.pixels()));
  assert.equal(frameHashOf(new Uint8ClampedArray([0, 0, 0, 255])), frameHashOf(new Uint8ClampedArray([0, 0, 0, 0])), 'alpha ignored');
  assert.notEqual(frameHashOf(new Uint8ClampedArray([1, 0, 0, 255])), frameHashOf(new Uint8ClampedArray([0, 0, 1, 255])));
});
