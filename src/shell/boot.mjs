/**
 * boot.mjs — the page's entry point, and the only shell module that touches the real world: the document,
 * window, localStorage, AudioContext, the clock and requestAnimationFrame (code-design C2, C5). Everything it
 * imports takes those as arguments; src/tests/unit/shell-boundary.test.mjs holds the line. Importing this
 * module does nothing: only calling boot() touches the document.
 *
 * boot({ createAdapter, aspects, pad, defaultTheme, storagePrefix, assetsPrefix, win }) → Promise<void>
 *   createAdapter  required. ({ assets }) => adapter | Promise<adapter>. `assets` is the assets.mjs reader. The
 *                  shell awaits only when it is handed a thenable, so a synchronous adapter boots in the same
 *                  tick as the call. adapter.load(rom) may also return a promise.
 *   aspects        required. { [name]: null | number }: the display.aspect vocabulary (runtime/display.mjs).
 *   pad            required. The pad object the start screen and the controls overlay draw (controller-diagram.mjs).
 *   defaultTheme   required. string; stage.dataset.theme = config.shell.theme || defaultTheme.
 *   storagePrefix  optional, default 'console-kit'. localStorage keys are `${storagePrefix}:${slug}:ui:v1`.
 *   assetsPrefix   optional, default 'console-kit-asset-'. The id prefix of the asset data blocks.
 *   win            optional, default `window`. A test hands a fake window (its `document` is used).
 *   Never throws: the returned promise resolves after a boot failure has been shown in #console-kit-error and logged.
 *
 * Boot: read the inlined config (#console-kit-config, JSON), the about screen's texts (#console-kit-texts, JSON)
 * and the ROM (#console-kit-rom, base64), make the adapter, load the ROM, then wire:
 *   display     the canvas, sized to the window by `display.scaling` ("integer" | "fit") and `display.aspect`
 *               (a name in the kit's aspects table), re-fitted on resize and on fullscreen changes;
 *   loop        frames at the console's fps off requestAnimationFrame, paused while the window is
 *               blurred (`features.pauseOnBlur`), while the tab is hidden, and by the pause key;
 *   audio       started by the first key press, click or tap (browsers allow sound only after a gesture),
 *               fed after every batch of frames, silent while paused; its gain is `shell.volume` times the
 *               player's level (full, half, off), which the volume key steps and `ui:v1` remembers;
 *   input       keydown/keyup through the config's key map (`keymap.player1`, `keymap.player2`), plus the
 *               hotkeys: fullscreen, pause, overlay, about, volume (`keymap.*`); all buttons released on blur,
 *               when the tab is hidden and when a screen opens over the game;
 *   screens     the start screen (the game waits behind it, pause reason 'start'; dismissing it is the audio
 *               gesture), the controls overlay ('overlay') and the about screen ('about'). One keydown
 *               listener routes keys: an open about screen gets them first, then the overlay, then the start
 *               screen, and only with none of them open do they reach the game. The stage's data-theme is
 *               `shell.theme`;
 *   fullscreen  the stage element (every screen lives inside it), toggled by the key and the screens' buttons;
 *   touch       the on-screen touch pad (screens/touch-controls.mjs) in #console-kit-touch: only in a browser (not the
 *               desktop app: told by user agent and scheme, see the comment in wire()), on a device with touch, unless `features.touchControls` is explicitly false (unset = auto-show); the overlay's toggle
 *               stores `ui.touch` (false = off on this device); released with the keys on blur, hidden tab, or a screen opening;
 *   storage     the one localStorage choke point (memory fallback in a sandboxed iframe); reads and
 *               normalises the `ui:v1` record at boot ({ volume, touch }; touch is only ever written as a boolean);
 *   platform    window.ConsoleKitPlatform, if a wrapper filled it (L13);
 *   test hooks  window.__consoleKit (testhooks.mjs).
 * A boot failure is shown on the page and logged.
 */

import { createDisplay } from './runtime/display.mjs';
import { createLoop } from './runtime/loop.mjs';
import { createAudio } from './runtime/audio.mjs';
import { createInput } from './runtime/input.mjs';
import { createFullscreen } from './runtime/fullscreen.mjs';
import { createStorage } from './runtime/storage.mjs';
import { readPlatform } from './platform.mjs';
import { createTestHooks } from './testhooks.mjs';
import { createTouchControls } from './screens/touch-controls.mjs';
import { createStartScreen } from './screens/start-screen.mjs';
import { createControlsOverlay } from './screens/controls-overlay.mjs';
import { createAboutScreen } from './screens/about-screen.mjs';
import { createAssets, DEFAULT_ASSET_PREFIX } from './assets.mjs';
import { validateAdapter } from '../emulator/adapter.mjs';

export { boot };

function decodeBase64(text) {
  const binary = atob(text.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const UI_KEY = 'ui:v1';
const LEVELS = [1, 0.5, 0];                         // the volume key's steps, times shell.volume
const LEVEL_NAMES = new Map([[1, 'full'], [0.5, 'half'], [0, 'off']]);
const SHELL_ACTIONS = ['about', 'fullscreen', 'volume', 'overlay', 'pause'];

const isThenable = (v) => v !== null && (typeof v === 'object' || typeof v === 'function') && typeof v.then === 'function';

async function boot({ createAdapter, aspects, pad, defaultTheme, storagePrefix = 'console-kit', assetsPrefix = DEFAULT_ASSET_PREFIX, win = globalThis.window } = {}) {
  try {
    const pending = bringUp({ createAdapter, aspects, pad, defaultTheme, storagePrefix, assetsPrefix, win });
    if (isThenable(pending)) await pending;
  } catch (err) {
    const box = win?.document?.getElementById('console-kit-error');
    if (box) { box.textContent = `The game could not start: ${err.message}`; box.hidden = false; }
    console.error(err);
  }
}

function bringUp(opts) {
  const { createAdapter, aspects, pad, defaultTheme, storagePrefix, assetsPrefix, win } = opts;
  const document = win.document;
  const window = win;
  const config = JSON.parse(document.getElementById('console-kit-config').textContent);
  const textsBlock = document.getElementById('console-kit-texts');
  const texts = textsBlock ? JSON.parse(textsBlock.textContent) : { about: null, privacy: null, licences: [] };
  const rom = decodeBase64(document.getElementById('console-kit-rom').textContent);
  const assets = createAssets({ doc: document, prefix: assetsPrefix, decodeBase64 });
  if (config.display?.background) document.documentElement.style.setProperty('--console-kit-background', config.display.background);
  const features = config.features ?? {};

  const storage = createStorage({ backing: () => window.localStorage, prefix: `${storagePrefix}:${config.slug || 'game'}:` });
  const stored = storage.getJSON(UI_KEY, null);
  const ui = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  storage.setJSON(UI_KEY, ui);
  const platform = readPlatform({ host: window });

  // A synchronous adapter runs everything below in this same tick; a promise (an async core) defers it.
  const made = typeof createAdapter === 'function' ? createAdapter({ assets }) : null;
  if (made === null) throw new TypeError('boot({ createAdapter }): createAdapter is required and must be a function');
  return chain(made, (adapter) => {
    validateAdapter(adapter);
    return chain(adapter.load(rom), () => wire(adapter));
  });

  function wire(adapter) {
  const { width, height, fps, buttons } = adapter.constants;

  const canvas = document.getElementById('console-kit-screen');
  const stage = document.getElementById('console-kit-stage');
  stage.dataset.theme = config.shell?.theme || defaultTheme;
  const aspect = config.display?.aspect ?? Object.keys(aspects)[0];
  const scaling = config.display?.scaling ?? 'integer';
  const display = createDisplay({ canvas, width, height, aspect, aspects, scaling });
  let fitted = null;
  const fit = () => { fitted = display.resize(window.innerWidth, window.innerHeight); };
  fit();
  window.addEventListener('resize', fit);

  const master = typeof config.shell?.volume === 'number' ? config.shell.volume : 1;
  let level = LEVELS.includes(ui.volume) ? ui.volume : 1;
  const audio = createAudio({
    createContext: () => {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) throw new Error('no Web Audio in this browser');
      return new Context();
    },
    volume: master * level,
  });

  const frame = new Uint8ClampedArray(width * height * 4);
  const loop = createLoop({
    frameMs: 1000 / fps,
    runFrame: () => adapter.frame(),
    afterFrames: () => audio.feed(adapter.audioSamples()),
    render: () => display.draw(adapter.pixels(frame)),
    schedule: (cb) => window.requestAnimationFrame(cb),
    cancel: (h) => window.cancelAnimationFrame(h),
    now: () => performance.now(),
  });
  const pause = (reason) => { loop.pause(reason); audio.setPaused(loop.paused); };
  const resume = (reason) => { loop.resume(reason); audio.setPaused(loop.paused); };

  const fullscreen = createFullscreen({ element: stage, doc: document });
  const onFullscreenChange = () => { fullscreen.sync(); fit(); };
  document.addEventListener('fullscreenchange', onFullscreenChange);
  document.addEventListener('webkitfullscreenchange', onFullscreenChange);

  const setButton = (player, name, down) => adapter.button(player, name, down);
  const keymap = config.keymap ?? {};

  // ── the toast: one short line (the sound level) for a moment, also read out through its aria-live ──
  const toastBox = document.getElementById('console-kit-toast');
  let toastTimer = null;
  const toast = (text) => {
    if (!toastBox) return;
    toastBox.textContent = text;
    toastBox.hidden = false;
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toastBox.hidden = true; toastTimer = null; }, 1500);
  };

  // ── screens ──
  let input = null;
  const activeElement = () => document.activeElement;
  let touch = null;
  const releaseAll = () => { if (input) input.releaseAll(); if (touch) touch.releaseAll(); };
  const soundLabel = () => `Sound: ${LEVEL_NAMES.get(level)}`;
  let overlay = null;
  // on-screen touch pad: a browser only (never the desktop wrapper), on a device that reports touch, unless the developer set features.touchControls to false (unset or true = on: auto-show, D6);
  // ui.touch === false is the player's per-device hide switch (the overlay's toggle, default visible); a developer-off build has neither pad nor toggle
  const touchRoot = document.getElementById('console-kit-touch');
  // The desktop app has no preload (E5), so window.ConsoleKitPlatform is never filled there and `platform.provided` alone cannot tell it
  // from a browser: it is also told by its user agent ("Electron/45") and by its own scheme (<scheme>://app, not http, https or file).
  const inBrowser = !platform.provided && !/\bElectron\//.test(window.navigator?.userAgent ?? '') && ['http:', 'https:', 'file:'].includes(window.location?.protocol);
  const touchWanted = features.touchControls !== false && inBrowser && !!touchRoot && (window.navigator?.maxTouchPoints ?? 0) > 0;
  const touchLabel = () => `Touch controls: ${ui.touch === false ? 'off' : 'on'}`;
  const toggleTouch = () => {
    if (!touch) return;
    ui.touch = ui.touch === false;
    storage.setJSON(UI_KEY, ui);
    if (ui.touch === false) touch.unmount(); else touch.mount();
    if (overlay) overlay.setTouchLabel(touchLabel());
  };
  const cycleVolume = () => {
    level = LEVELS[(LEVELS.indexOf(level) + 1) % LEVELS.length];
    audio.setVolume(master * level);
    ui.volume = level;
    storage.setJSON(UI_KEY, ui);
    if (overlay) overlay.setSoundLabel(soundLabel());
    toast(soundLabel());
  };
  const toggleFullscreen = () => { fullscreen.toggle(); };

  if (touchWanted) {
    touch = createTouchControls({ root: touchRoot, pad, buttons, setButton, config, platform });
    if (ui.touch !== false) touch.mount();
  }

  const about = features.aboutScreen === false ? null : createAboutScreen({
    root: document.getElementById('console-kit-about'),
    config, texts, activeElement,
    onOpen: () => { releaseAll(); pause('about'); },
    onClose: () => { resume('about'); },
  });
  const openAbout = (from) => { if (about) about.show(from); };
  const overlayRoot = document.getElementById('console-kit-overlay');
  overlay = features.controlsOverlay === false ? null : createControlsOverlay({
    root: overlayRoot,
    config, pad, activeElement,
    canFullscreen: fullscreen.supported,
    soundLabel: soundLabel(),
    touchLabel: touchWanted ? touchLabel() : null,
    onTouch: toggleTouch,
    onOpen: () => { releaseAll(); pause('overlay'); },
    onClose: () => { resume('overlay'); },
    onAbout: openAbout,
    onFullscreen: toggleFullscreen,
    onSound: cycleVolume,
  });
  let start = null;
  const startGame = () => {
    if (!start || !start.isOpen()) return;
    start.hide();
    overlayRoot.hidden = false;
    resume('start');
  };
  if (features.startScreen !== false) {
    start = createStartScreen({
      root: document.getElementById('console-kit-start'),
      config, pad,
      canFullscreen: fullscreen.supported,
      onStart: startGame,
      onAbout: openAbout,
      onFullscreen: toggleFullscreen,
    });
  }

  const runAction = (action) => {
    if (action === 'about') openAbout(null);
    else if (action === 'fullscreen') toggleFullscreen();
    else if (action === 'volume') cycleVolume();
    else if (action === 'overlay') { if (overlay) overlay.toggle(); }
    else if (action === 'pause') { if (loop.reasons.includes('user')) resume('user'); else pause('user'); }
  };
  const hotkeys = {};
  for (const action of SHELL_ACTIONS) {
    if (!keymap[action]) continue;
    if (action === 'about' && !about) continue;
    if (action === 'overlay' && !overlay) continue;
    hotkeys[keymap[action]] = () => runAction(action);
  }
  input = createInput({ keymap, buttons, setButton, hotkeys });
  // the about, fullscreen and sound keys work over the start screen and the overlay too
  const screenHotkey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return null;
    return ['about', 'fullscreen', 'volume'].find((a) => keymap[a] === e.code && Object.hasOwn(hotkeys, e.code)) ?? null;
  };
  window.addEventListener('keydown', (e) => {
    if (about && about.isOpen()) { about.handleKey(e); return; }
    const hot = screenHotkey(e);
    if ((overlay && overlay.isOpen()) || (start && start.isOpen())) {
      if (overlay && overlay.isOpen() && overlay.handleKey(e)) return;
      if (hot) { e.preventDefault(); if (!e.repeat) runAction(hot); return; }
      if (start && start.isOpen()) start.handleKey(e);
      return;
    }
    input.keydown(e);
  });
  window.addEventListener('keyup', (e) => { input.keyup(e); });

  // sound may start only inside a user gesture: the first key press, click or tap
  const gestures = ['keydown', 'pointerdown', 'touchend'];
  const startAudio = () => {
    audio.start();
    for (const g of gestures) window.removeEventListener(g, startAudio, true);
  };
  for (const g of gestures) window.addEventListener(g, startAudio, true);

  const pauseOnBlur = config.features?.pauseOnBlur !== false;
  window.addEventListener('blur', () => { releaseAll(); if (pauseOnBlur) pause('blur'); });
  window.addEventListener('focus', () => { resume('blur'); });
  const onVisibility = () => {
    if (document.hidden) { releaseAll(); pause('hidden'); } else resume('hidden');
  };
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();

  window.__consoleKit = createTestHooks({
    adapter,
    audio,
    setButton,
    startGame,
    loop: { pause, resume, step: (n) => loop.step(n) },
    readScreen: () => ({
      name: about && about.isOpen() ? 'about' : overlay && overlay.isOpen() ? 'overlay' : start && start.isOpen() ? 'start' : 'game',
      frames: loop.frames,
      paused: loop.paused,
      reasons: loop.reasons,
      width, height, aspect, scaling,
      cssWidth: fitted ? fitted.cssWidth : 0,
      cssHeight: fitted ? fitted.cssHeight : 0,
      fullscreen: fullscreen.active,
      fullscreenRequests: fullscreen.requests,
      storage: storage.mode,
      platform: platform.provided,
      volume: master * level,
      touch: touch ? { active: touch.isActive(), held: touch.held() } : null,
    }),
  });

  if (start) {
    pause('start');
    overlayRoot.hidden = true;
    start.show();
  }
  loop.start();
  }
}

// run fn on the value now when it is not a promise, else after it resolves
function chain(value, fn) {
  return isThenable(value) ? value.then(fn) : fn(value);
}
