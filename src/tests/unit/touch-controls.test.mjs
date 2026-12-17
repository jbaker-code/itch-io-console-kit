/**
 * touch-controls.test.mjs — the on-screen touch pad as a pure factory (screens/touch-controls.mjs): the layout it derives
 * from the kit's pad, the markup, and the pointer → setButton translation with a fake root (no DOM).
 *
 * Run: node --test src/tests/unit/touch-controls.test.mjs
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { touchLayout, renderTouch, createTouchControls } from '../../shell/screens/touch-controls.mjs';
import { renderOverlay } from '../../shell/screens/controls-overlay.mjs';

const BUTTONS = ['up', 'down', 'left', 'right', 'b', 'a', 'start'];
const PAD = { names: { up: 'Up', down: 'Down', left: 'Left', right: 'Right', b: 'B', a: 'A', start: 'Start' }, readmeOrder: ['a', 'b', 'start'] };

// a root that records its listeners and hands out targets the way a real event's closest('[data-touch]') would
function fakeRoot() {
  const listeners = new Map();
  return {
    innerHTML: '', hidden: true,
    addEventListener(t, f) { listeners.set(t, f); },
    removeEventListener(t, f) { if (listeners.get(t) === f) listeners.delete(t); },
    listeners,
    fire(type, name, pointerId) {
      const target = { dataset: { touch: name }, closest() { return name === null ? null : this; }, setPointerCapture() {} };
      let prevented = false;
      listeners.get(type)?.({ type, target, pointerId, preventDefault() { prevented = true; } });
      return prevented;
    },
  };
}
function make(over = {}) {
  const calls = [];
  const root = fakeRoot();
  const touch = createTouchControls({ root, pad: PAD, buttons: BUTTONS, setButton: (...a) => calls.push(a), config: {}, platform: { provided: false }, ...over });
  return { root, touch, calls };
}

test('touchLayout: the default is the directions present, then readmeOrder, then anything left over, with no duplicates', () => {
  assert.deepEqual(touchLayout({ pad: PAD, buttons: BUTTONS }), { dpad: ['up', 'down', 'left', 'right'], actions: ['a', 'b', 'start'], center: [] });
  assert.deepEqual(touchLayout({ pad: PAD, buttons: ['left', 'right', 'a', 'select'] }), { dpad: ['left', 'right'], actions: ['a', 'select'], center: [] }, 'a button not in readmeOrder is still reachable; absent ones are dropped');
  assert.deepEqual(touchLayout({ pad: { readmeOrder: ['a', 'a'] }, buttons: ['a'] }).actions, ['a']);
});

test('touchLayout: pad.touch from the kit wins, filtered to the buttons that exist', () => {
  const pad = { ...PAD, touch: { dpad: ['up', 'down', 'left', 'right', 'ghost'], actions: ['a', 'b'], center: ['start'] } };
  assert.deepEqual(touchLayout({ pad, buttons: BUTTONS }), { dpad: ['up', 'down', 'left', 'right'], actions: ['a', 'b'], center: ['start'] });
});

test('renderTouch: one 44px-class button per placed control with its testid and the pad\'s name, escaped', () => {
  const html = renderTouch({ pad: { ...PAD, names: { ...PAD.names, a: '<A>' } }, buttons: BUTTONS });
  for (const n of BUTTONS) assert.match(html, new RegExp(`data-touch="${n}" data-testid="touch-${n}"`));
  assert.match(html, /touch-dpad/);
  assert.match(html, /touch-actions/);
  assert.match(html, /&lt;A&gt;/);
  assert.doesNotMatch(html, /<A>/);
});

test('mount draws the layer and a press and release reach setButton(1, name, down) once each; unmount removes it', () => {
  const { root, touch, calls } = make();
  assert.equal(touch.isActive(), false);
  touch.mount();
  assert.equal(touch.isActive(), true);
  assert.equal(root.hidden, false);
  assert.match(root.innerHTML, /data-touch="a"/);
  assert.equal(root.fire('pointerdown', 'a', 1), true, 'the default (scroll, zoom, a synthesized click) is prevented');
  assert.deepEqual(calls, [[1, 'a', true]]);
  root.fire('pointerup', 'a', 1);
  assert.deepEqual(calls, [[1, 'a', true], [1, 'a', false]]);
  touch.unmount();
  assert.equal(touch.isActive(), false);
  assert.equal(root.innerHTML, '');
  assert.equal(root.listeners.size, 0, 'no listener left behind');
});

test('multi-touch: two fingers press two buttons; two fingers on one button release it only when the last lets go', () => {
  const { root, touch, calls } = make();
  touch.mount();
  root.fire('pointerdown', 'right', 1);
  root.fire('pointerdown', 'a', 2);
  assert.deepEqual(touch.held(), ['a', 'right']);
  root.fire('pointerdown', 'a', 3);
  assert.equal(calls.filter((c) => c[1] === 'a' && c[2] === true).length, 1, 'a second finger on a held button presses nothing new');
  root.fire('pointerup', 'a', 2);
  assert.deepEqual(touch.held(), ['a', 'right'], 'one finger is still on a');
  root.fire('pointercancel', 'a', 3);
  assert.deepEqual(touch.held(), ['right']);
  root.fire('lostpointercapture', 'right', 1);
  assert.deepEqual(touch.held(), []);
  assert.deepEqual(calls.filter((c) => c[2] === false).map((c) => c[1]).sort(), ['a', 'right']);
});

test('releaseAll lets go of every held button once and a late up event does nothing; unmount releases too', () => {
  const { root, touch, calls } = make();
  touch.mount();
  root.fire('pointerdown', 'left', 1);
  root.fire('pointerdown', 'b', 2);
  touch.releaseAll();
  assert.deepEqual(touch.held(), []);
  assert.deepEqual(calls.filter((c) => !c[2]).map((c) => c[1]).sort(), ['b', 'left']);
  const n = calls.length;
  root.fire('pointerup', 'left', 1);
  assert.equal(calls.length, n, 'the finger that was already released is not released twice');
  root.fire('pointerdown', 'up', 5);
  touch.unmount();
  assert.deepEqual(calls.at(-1), [1, 'up', false]);
});

test('a pointer on no button, or on a name the adapter lacks, does nothing; the desktop wrapper never gets a layer', () => {
  const { root, touch, calls } = make();
  touch.mount();
  assert.equal(root.fire('pointerdown', null, 1), false);
  assert.equal(root.fire('pointerdown', 'turbo', 2), false);
  assert.deepEqual(calls, []);
  const electron = make({ platform: { provided: true } });
  electron.touch.mount();
  assert.equal(electron.touch.isActive(), false, 'platform.provided: nothing drawn');
  assert.equal(electron.root.innerHTML, '');
  assert.equal(electron.root.listeners.size, 0);
});

test('the overlay draws the Touch controls toggle only when given a label', () => {
  assert.doesNotMatch(renderOverlay({ config: { shell: { controllerDiagram: false }, keymap: { player1: {} } }, pad: { ...PAD, keys: [] } }), /overlay-touch/);
  assert.match(renderOverlay({ config: { shell: { controllerDiagram: false }, keymap: { player1: {} } }, pad: { ...PAD, keys: [] }, touchLabel: 'Touch controls: on' }), /data-action="touch" data-testid="overlay-touch">Touch controls: on</);
});
