/**
 * controls-overlay.mjs — the controls overlay over the running game: the same controller diagram as the start
 * screen, the hotkeys, and buttons for sound, fullscreen and the about screen. The game is paused while it shows
 * (boot.mjs holds pause reason 'overlay'). It opens on `keymap.overlay` (default H) or the small Menu button in the
 * corner of the game, and closes on the same key, Escape, or its × button.
 *
 * renderOverlay({ config, pad, canFullscreen, soundLabel }) → string
 *   The corner Menu button and the dialog panel (role="dialog", aria-modal, labelled by its heading), with the
 *   × close button first (initial focus), "Paused", the pad, the hotkeys, then Sound (its label shows the
 *   current level), Fullscreen (when `features.fullscreenButton` is on and canFullscreen) and About (when
 *   `features.aboutScreen` is on), and Touch controls (when touchLabel is given). Every text goes through markup.esc.
 *
 * createControlsOverlay({ root, config, canFullscreen, activeElement, onOpen, onClose, onAbout, onFullscreen,
 *                         onSound, onTouch, soundLabel, touchLabel }) → { show(), hide(), toggle(), isOpen(), handleKey(e), setSoundLabel(text), setTouchLabel(text) }
 *   root            the element this overlay owns (#console-kit-overlay); it holds the Menu button and the panel.
 *   activeElement() returns the focused element (boot.mjs: () => document.activeElement), for the focus trap
 *                   and to give focus back on close.
 *   onOpen/onClose  boot.mjs pauses and resumes the game with them.
 *   onAbout(from), onFullscreen(), onSound(), onTouch()   the panel's buttons.
 *   touchLabel      null (default) draws no touch button; a string ("Touch controls: on") draws the on/off toggle for the
 *                   on-screen touch pad, which boot.mjs offers only on a touch device in a browser (touch-controls.mjs).
 *   handleKey(e) is boot.mjs's keydown while the overlay is open: Escape or the overlay key closes it, Tab stays
 *   inside the panel; anything else returns false (boot.mjs then tries its other hotkeys).
 */

import { esc, hotkeysHtml } from './markup.mjs';
import { controllerSvg, controlsList } from './controller-diagram.mjs';
import { trapTab, isCloseKey } from './dialog.mjs';

export { renderOverlay, createControlsOverlay };

function renderOverlay({ config, pad, canFullscreen = false, soundLabel = 'Sound: full', touchLabel = null }) {
  const player1 = config?.keymap?.player1;
  const diagram = config?.shell?.controllerDiagram === false ? controlsList(player1, pad) : controllerSvg(player1, pad);
  const about = config?.features?.aboutScreen !== false;
  const full = config?.features?.fullscreenButton !== false && canFullscreen;
  return [
    '<button type="button" class="ui-button overlay-menu" data-action="open" data-testid="overlay-menu" aria-label="Controls and menu" title="Controls and menu">Menu</button>',
    '<div class="overlay-panel ui-dialog" role="dialog" aria-modal="true" aria-labelledby="console-kit-overlay-title" data-testid="overlay-panel" hidden>',
    '<button type="button" class="dialog-close" data-action="close" data-testid="modal-close-x" aria-label="Close" title="Close">×</button>',
    '<h2 id="console-kit-overlay-title" class="dialog-title">Paused</h2>',
    `<div class="overlay-pad">${diagram}</div>`,
    hotkeysHtml(config, { cls: 'overlay-hotkeys' }),
    '<div class="overlay-buttons">',
    `<button type="button" class="ui-button" data-action="sound" data-testid="overlay-sound">${esc(soundLabel)}</button>`,
    touchLabel ? `<button type="button" class="ui-button" data-action="touch" data-testid="overlay-touch">${esc(touchLabel)}</button>` : '',
    full ? '<button type="button" class="ui-button" data-action="fullscreen" data-testid="overlay-fullscreen">Fullscreen</button>' : '',
    about ? '<button type="button" class="ui-button" data-action="about" data-testid="overlay-about">About</button>' : '',
    '</div>',
    '</div>',
  ].join('');
}

function createControlsOverlay({ root, config, pad, canFullscreen = false, activeElement = () => null, onOpen = () => {}, onClose = () => {}, onAbout = () => {}, onFullscreen = () => {}, onSound = () => {}, onTouch = () => {}, soundLabel = 'Sound: full', touchLabel = null }) {
  let open = false;
  let returnTo = null;
  root.innerHTML = renderOverlay({ config, pad, canFullscreen, soundLabel, touchLabel });
  const panel = root.querySelector('.overlay-panel');
  const menu = root.querySelector('[data-action="open"]');
  const hotkey = config?.keymap?.overlay;

  function show() {
    if (open) return;
    open = true;
    returnTo = activeElement();
    panel.hidden = false;
    root.classList.add('is-open');
    onOpen();
    const close = panel.querySelector('[data-action="close"]');
    if (close) close.focus();
  }

  function hide() {
    if (!open) return;
    open = false;
    panel.hidden = true;
    root.classList.remove('is-open');
    onClose();
    const back = returnTo && returnTo !== menu ? returnTo : menu;
    returnTo = null;
    if (back && typeof back.focus === 'function') back.focus();
  }

  root.addEventListener('click', (e) => {
    const button = e.target && typeof e.target.closest === 'function' ? e.target.closest('[data-action]') : null;
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'open') show();
    else if (action === 'close') hide();
    else if (action === 'sound') onSound();
    else if (action === 'touch') onTouch();
    else if (action === 'fullscreen') onFullscreen();
    else if (action === 'about') onAbout(button);
  });

  function handleKey(e) {
    if (!open || !e) return false;
    if (isCloseKey(e, hotkey)) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      if (!e.repeat) hide();
      return true;
    }
    return trapTab(e, panel, activeElement());
  }

  return {
    show,
    hide,
    toggle() { if (open) hide(); else show(); },
    isOpen: () => open,
    handleKey,
    setSoundLabel(text) {
      const b = root.querySelector('[data-action="sound"]');
      if (b) b.textContent = text;
    },
    setTouchLabel(text) {
      const b = root.querySelector('[data-action="touch"]');
      if (b) b.textContent = text;
    },
  };
}
