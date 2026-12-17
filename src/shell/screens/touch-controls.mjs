/**
 * touch-controls.mjs — the on-screen touch pad: a d-pad and an action cluster drawn over the game, for a phone or
 * tablet that has no keyboard. Web only: boot.mjs builds it for a browser (never the desktop app) on a device that
 * reports touch, and unless the developer set `features.touchControls` to false (unset = on) and the player has not switched it off.
 *
 * touchLayout({ pad, buttons }) → { dpad: [name], actions: [name], center: [name] }
 *   Which buttons go where. A kit may supply `pad.touch = { dpad, actions, center }` (lists of button names; names
 *   that are not in `buttons` are dropped). Without it: dpad = the directions (up, down, left, right) present in
 *   `buttons`, actions = `pad.readmeOrder` filtered to `buttons` (the order the README controls use), and any other
 *   button not yet placed is added to the actions. Nothing here names a console.
 *
 * renderTouch({ pad, buttons }) → string
 *   The markup: `.touch-dpad` (a cross of `.touch-btn` buttons) at the lower left, `.touch-actions` at the lower
 *   right, and `.touch-center` (small buttons, e.g. Start) between them when the layout has any. Every control is a
 *   `<button type="button" class="touch-btn" data-touch="<name>" data-testid="touch-<name>">` whose label is
 *   `pad.names[name]`. Every text goes through markup.esc.
 *
 * createTouchControls({ root, pad, buttons, setButton, config, platform }) → { mount(), unmount(), isActive(), releaseAll(), held() }
 *   root        the element that holds the layer (#console-kit-touch inside the stage); this module touches nothing else.
 *   setButton   (player, name, down) — the adapter's button(), the seam createInput uses; player is always 1.
 *   config      the page config (read for nothing today; kept so a later size or handedness option has a place).
 *   platform    readPlatform()'s result; mount() does nothing when `platform.provided` is true (the desktop app).
 *   mount()     draws the layer and listens (pointer events, with touch-action: none in touch.css, so it works over
 *               plain http on iOS Safari); isActive() is true while it is drawn. unmount() releases every button and
 *               removes the layer. Both are safe to repeat.
 *   Multi-touch works: each finger presses its own button, and a button two fingers hold is released only when the last
 *   lets go. A pointer that ends, is cancelled, or is lost releases its button, so none can stick.
 *   releaseAll() lets go of everything (boot.mjs calls it on blur, when the tab is hidden and when a screen opens);
 *   held() → the names held now, sorted (the browser tests read it through the test hooks).
 * Reads no globals (C5): events arrive through the listeners it adds on `root`.
 */

import { esc } from './markup.mjs';

export { touchLayout, renderTouch, createTouchControls };

const DIRECTIONS = ['up', 'down', 'left', 'right'];

function touchLayout({ pad, buttons }) {
  const have = new Set(buttons);
  const keep = (list) => (Array.isArray(list) ? list.filter((n) => typeof n === 'string' && have.has(n)) : []);
  const seen = new Set();
  const once = (list) => list.filter((n) => (seen.has(n) ? false : (seen.add(n), true)));
  if (pad?.touch && typeof pad.touch === 'object') {
    const dpad = once(keep(pad.touch.dpad));
    const center = once(keep(pad.touch.center));
    const actions = once(keep(pad.touch.actions));
    return { dpad, actions, center };
  }
  const dpad = once(DIRECTIONS.filter((n) => have.has(n)));
  const actions = once(keep(pad?.readmeOrder));
  for (const n of buttons) if (!seen.has(n)) { seen.add(n); actions.push(n); }
  return { dpad, actions, center: [] };
}

function renderTouch({ pad, buttons }) {
  const { dpad, actions, center } = touchLayout({ pad, buttons });
  const label = (n) => esc(pad?.names?.[n] ?? n);
  const btn = (n, cls = '') => `<button type="button" class="touch-btn${cls}" data-touch="${esc(n)}" data-testid="touch-${esc(n)}" aria-label="${label(n)}"><span>${label(n)}</span></button>`;
  const out = [];
  if (dpad.length) out.push(`<div class="touch-dpad" data-testid="touch-dpad">${dpad.map((n) => btn(n, ` touch-dir touch-${esc(n)}`)).join('')}</div>`);
  if (center.length) out.push(`<div class="touch-center">${center.map((n) => btn(n, ' touch-small')).join('')}</div>`);
  if (actions.length) out.push(`<div class="touch-actions" data-testid="touch-actions">${actions.map((n) => btn(n, ' touch-action')).join('')}</div>`);
  return out.join('');
}

function createTouchControls({ root, pad, buttons, setButton, config, platform }) {
  void config;
  const names = new Set(buttons);
  const fingers = new Map();            // pointerId → button name
  const counts = new Map();             // button name → fingers holding it
  let active = false;

  const press = (name) => {
    const n = (counts.get(name) ?? 0) + 1;
    counts.set(name, n);
    if (n === 1) setButton(1, name, true);
  };
  const release = (name) => {
    const n = (counts.get(name) ?? 0) - 1;
    if (n > 0) { counts.set(name, n); return; }
    counts.delete(name);
    if (n === 0) setButton(1, name, false);
  };
  const nameOf = (e) => {
    const el = e && e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-touch]') : null;
    const name = el ? el.dataset.touch : null;
    return name && names.has(name) ? name : null;
  };

  const onDown = (e) => {
    const name = nameOf(e);
    if (name === null) return;
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, name);
    if (e.target && typeof e.target.setPointerCapture === 'function') {
      try { e.target.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone: the up event follows */ }
    }
    press(name);
  };
  const onEnd = (e) => {
    if (!fingers.has(e.pointerId)) return;
    const name = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    release(name);
  };
  const onMenu = (e) => { if (typeof e.preventDefault === 'function') e.preventDefault(); };
  const ENDS = ['pointerup', 'pointercancel', 'lostpointercapture'];

  function releaseAll() {
    const held = [...counts.keys()];
    fingers.clear();
    counts.clear();
    for (const name of held) setButton(1, name, false);
  }

  function mount() {
    if (active || platform?.provided) return;
    root.innerHTML = renderTouch({ pad, buttons });
    root.hidden = false;
    root.addEventListener('pointerdown', onDown);
    for (const t of ENDS) root.addEventListener(t, onEnd);
    root.addEventListener('contextmenu', onMenu);
    active = true;
  }

  function unmount() {
    if (!active) return;
    releaseAll();
    root.removeEventListener('pointerdown', onDown);
    for (const t of ENDS) root.removeEventListener(t, onEnd);
    root.removeEventListener('contextmenu', onMenu);
    root.innerHTML = '';
    root.hidden = true;
    active = false;
  }

  return { mount, unmount, isActive: () => active, releaseAll, held: () => [...counts.keys()].sort() };
}
