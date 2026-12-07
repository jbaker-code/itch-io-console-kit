/**
 * input.test.mjs — src/shell/runtime/input.mjs with synthetic KeyboardEvent-shaped objects.
 *
 * Guards: codes map through the config key map to (player, button); key repeat presses once; player 2 works when keymap.player2 is set and is ignored when null;
 * releaseAll() (blur) lets go of everything; keys aimed at a text field are left alone; Ctrl/Cmd/Alt combos
 * go to the browser but a key-up still releases; hotkeys fire once per press; default is prevented only for
 * keys the game uses. Uses the example's real key map (example/build-config.json).
 *
 * Run: node --test src/tests/unit/input.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInput, keyTable, isTextTarget } from '../../shell/runtime/input.mjs';
const BUTTONS = ['a', 'b', 'select', 'start', 'up', 'down', 'left', 'right'];

// A keymap shaped like a kit's config default (kept inline: the SDK tests need no kit on disk here).
const EXAMPLE_KEYMAP = {"player1":{"up":"ArrowUp","down":"ArrowDown","left":"ArrowLeft","right":"ArrowRight","a":"KeyX","b":"KeyZ","start":"Enter","select":"ShiftRight"},"player2":null,"overlay":"KeyH","fullscreen":"KeyF","about":"KeyI","pause":"KeyP","volume":"KeyM"};

function key(code, extra = {}) {
  const e = { code, repeat: false, target: null, ctrlKey: false, metaKey: false, altKey: false, prevented: false, ...extra };
  e.preventDefault = () => { e.prevented = true; };
  return e;
}
function rig(keymap = EXAMPLE_KEYMAP, hotkeys = {}) {
  const calls = [];
  const input = createInput({ keymap, buttons: BUTTONS, setButton: (p, b, d) => calls.push(`${p}:${b}:${d ? 'down' : 'up'}`), hotkeys });
  return { input, calls };
}

test('keyTable: the example key map, player 2 absent when null, unknown buttons ignored', () => {
  const t = keyTable({ keymap: EXAMPLE_KEYMAP, buttons: BUTTONS });
  assert.deepEqual(t.get('KeyX'), { player: 1, button: 'a' });
  assert.deepEqual(t.get('Enter'), { player: 1, button: 'start' });
  assert.equal(t.size, 8);
  const t2 = keyTable({ keymap: { player1: { a: 'KeyX', turbo: 'KeyT' }, player2: { a: 'KeyK' } }, buttons: BUTTONS });
  assert.equal(t2.has('KeyT'), false);
  assert.deepEqual(t2.get('KeyK'), { player: 2, button: 'a' });
});

test('a key press and release reach the adapter once each; default prevented so arrows do not scroll', () => {
  const { input, calls } = rig();
  const down = key('ArrowUp');
  assert.equal(input.keydown(down), true);
  assert.equal(down.prevented, true);
  input.keyup(key('ArrowUp'));
  assert.deepEqual(calls, ['1:up:down', '1:up:up']);
});

test('key repeat is suppressed: repeat events and a second keydown of a held key press nothing', () => {
  const { input, calls } = rig();
  input.keydown(key('KeyX'));
  input.keydown(key('KeyX', { repeat: true }));
  input.keydown(key('KeyX', { repeat: true }));
  input.keydown(key('KeyX'));                 // some browsers resend without repeat set
  input.keyup(key('KeyX'));
  assert.deepEqual(calls, ['1:a:down', '1:a:up']);
});

test('player 2 presses through keymap.player2; with player2 null its keys do nothing', () => {
  const keymap = { ...EXAMPLE_KEYMAP, player2: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', a: 'KeyK', b: 'KeyJ', start: 'KeyU', select: 'KeyY' } };
  const { input, calls } = rig(keymap);
  input.keydown(key('KeyK'));
  input.keydown(key('KeyX'));
  input.keyup(key('KeyK'));
  input.keyup(key('KeyX'));
  assert.deepEqual(calls, ['2:a:down', '1:a:down', '2:a:up', '1:a:up']);
  const one = rig();
  const e = key('KeyK');
  assert.equal(one.input.keydown(e), false);
  assert.equal(e.prevented, false, 'an unused key keeps its default');
  assert.deepEqual(one.calls, []);
});

test('releaseAll (blur): every held button released once, nothing stuck, later keyups ignored', () => {
  const { input, calls } = rig();
  input.keydown(key('ArrowRight'));
  input.keydown(key('KeyZ'));
  assert.deepEqual(input.held(), ['ArrowRight', 'KeyZ']);
  input.releaseAll();
  assert.deepEqual(calls.slice(2).sort(), ['1:b:up', '1:right:up']);
  assert.deepEqual(input.held(), []);
  assert.equal(input.keyup(key('KeyZ')), false);
  assert.equal(calls.length, 4);
  input.keydown(key('KeyZ'));
  assert.equal(calls.at(-1), '1:b:down', 'the key works again after a blur');
});

test('keys aimed at a text field are left to it', () => {
  const { input, calls } = rig();
  for (const target of [{ tagName: 'INPUT', type: 'text' }, { tagName: 'TEXTAREA' }, { tagName: 'SELECT' }, { tagName: 'DIV', isContentEditable: true }, { tagName: 'input', type: 'search' }]) {
    const e = key('KeyX', { target });
    assert.equal(input.keydown(e), false, JSON.stringify(target));
    assert.equal(e.prevented, false);
  }
  assert.deepEqual(calls, []);
  assert.equal(isTextTarget({ tagName: 'INPUT', type: 'checkbox' }), false, 'a checkbox is not a text field');
  assert.equal(isTextTarget({ tagName: 'CANVAS' }), false);
  assert.equal(isTextTarget(null), false);
});

test('Ctrl/Cmd/Alt combos go to the browser; a key-up after one still releases', () => {
  const { input, calls } = rig();
  const reload = key('KeyX', { metaKey: true });
  assert.equal(input.keydown(reload), false);
  assert.equal(reload.prevented, false);
  input.keydown(key('KeyZ'));
  input.keyup(key('KeyZ', { ctrlKey: true }));
  assert.deepEqual(calls, ['1:b:down', '1:b:up']);
});

test('hotkeys fire once per press, not on repeat, and are not pad buttons', () => {
  let fullscreen = 0;
  let pause = 0;
  const { input, calls } = rig(EXAMPLE_KEYMAP, { F11: () => fullscreen++, KeyP: () => pause++ });
  const e = key('F11');
  assert.equal(input.keydown(e), true);
  assert.equal(e.prevented, true, 'F11 default prevented so the page, not the browser chrome, goes fullscreen');
  input.keydown(key('F11', { repeat: true }));
  input.keyup(key('F11'));
  input.keydown(key('F11'));
  input.keydown(key('KeyP'));
  assert.equal(fullscreen, 2);
  assert.equal(pause, 1);
  assert.deepEqual(calls, []);
});
