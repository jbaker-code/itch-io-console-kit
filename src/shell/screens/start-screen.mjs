/**
 * start-screen.mjs — the first thing a player sees: the game's title, the controller with the configured keys,
 * the shell's hotkeys, and "click or press any key to start". The game waits behind it, paused; the click or key
 * press that dismisses it is also the user gesture that lets the browser start sound (boot.mjs's gesture hook).
 *
 * renderStartScreen({ config, pad, canFullscreen }) → string
 *   The markup: title (`config.title`), the pad (controller-diagram.mjs; a text list when
 *   `shell.controllerDiagram` is false), the prompt (`shell.startPrompt`), the hotkey list, and the buttons
 *   Start, About (when `features.aboutScreen` is on) and Fullscreen (when `features.fullscreenButton` is on and
 *   canFullscreen). Every text goes through markup.esc.
 *
 * createStartScreen({ root, config, canFullscreen, onStart, onAbout, onFullscreen })
 *   → { show(), hide(), isOpen(), handleKey(event) → boolean, focusStart() }
 *   root           the element this screen owns (the template's #console-kit-start); nothing else is touched.
 *   onStart()      the player asked to play: boot.mjs hides the screen and lets the game run.
 *   onAbout(from)  the About button; `from` is the button, for focus to come back to.
 *   onFullscreen() the Fullscreen button.
 *   A click anywhere on the screen that is not the About or Fullscreen button starts the game.
 *   handleKey(e) is boot.mjs's keydown while the screen is open; it returns true when it used the key:
 *     - Tab, Shift, Ctrl, Alt, Cmd and Caps Lock are left alone (keyboard navigation between the buttons);
 *     - Enter or Space on the focused About or Fullscreen button is left to the button;
 *     - any other key starts the game (and is swallowed, so it does not also press a game button).
 *   boot.mjs handles the about, fullscreen and sound hotkeys before calling handleKey, so those don't start.
 *   show() focuses the Start button so Enter starts and the focus ring is where the eye is.
 */

import { esc, hotkeysHtml } from './markup.mjs';
import { controllerSvg, controlsList } from './controller-diagram.mjs';

export { renderStartScreen, createStartScreen, PASS_THROUGH_CODES };

// keys that move focus or are only modifiers: never "any key"
const PASS_THROUGH_CODES = Object.freeze(new Set(['Tab', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'CapsLock']));

function renderStartScreen({ config, pad, canFullscreen = false }) {
  const player1 = config?.keymap?.player1;
  const diagram = config?.shell?.controllerDiagram === false ? controlsList(player1, pad) : controllerSvg(player1, pad);
  const about = config?.features?.aboutScreen !== false;
  const full = config?.features?.fullscreenButton !== false && canFullscreen;
  const prompt = config?.shell?.startPrompt || 'Click or press any key to start';
  return [
    '<div class="start-panel">',
    `<h1 class="start-title" data-testid="start-title">${esc(config?.title || 'Game')}</h1>`,
    `<div class="start-pad">${diagram}</div>`,
    `<p class="start-prompt" data-testid="start-prompt">${esc(prompt)}</p>`,
    hotkeysHtml(config, { cls: 'start-hotkeys' }),
    '<div class="start-buttons">',
    '<button type="button" class="ui-button ui-button--primary" data-action="start" data-testid="start-button">Start</button>',
    about ? '<button type="button" class="ui-button" data-action="about" data-testid="start-about">About</button>' : '',
    full ? '<button type="button" class="ui-button" data-action="fullscreen" data-testid="start-fullscreen">Fullscreen</button>' : '',
    '</div>',
    '</div>',
  ].join('');
}

function createStartScreen({ root, config, pad, canFullscreen = false, onStart = () => {}, onAbout = () => {}, onFullscreen = () => {} }) {
  let open = false;
  root.innerHTML = renderStartScreen({ config, pad, canFullscreen });
  root.hidden = true;

  const actionOf = (target) => (target && typeof target.closest === 'function' ? target.closest('[data-action]') : null);

  root.addEventListener('click', (e) => {
    if (!open) return;
    const button = actionOf(e.target);
    const action = button ? button.dataset.action : 'start';
    if (action === 'about') onAbout(button);
    else if (action === 'fullscreen') onFullscreen();
    else onStart();
  });

  // A framed page (itch's embed) that has had no click or key yet may not move focus: Chromium refuses it and logs "Permissions
  // policy violation: focus-without-user-activation" on the console. Keys still start the game without a focused button (handleKey).
  function mayFocus() {
    const win = root.ownerDocument?.defaultView;
    if (!win || win === win.top) return true;
    return Boolean(win.navigator?.userActivation?.hasBeenActive);
  }

  function focusStart() {
    const b = root.querySelector('[data-action="start"]');
    if (b && typeof b.focus === 'function' && mayFocus()) b.focus();
  }

  function handleKey(e) {
    if (!open || !e) return false;
    if (e.ctrlKey || e.metaKey || e.altKey || PASS_THROUGH_CODES.has(e.code)) return false;
    const button = actionOf(e.target);
    const action = button && root.contains(button) ? button.dataset.action : null;
    if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') && (action === 'about' || action === 'fullscreen')) return false;
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (!e.repeat) onStart();
    return true;
  }

  return {
    show() { open = true; root.hidden = false; focusStart(); },
    hide() { open = false; root.hidden = true; },
    isOpen: () => open,
    handleKey,
    focusStart,
  };
}
