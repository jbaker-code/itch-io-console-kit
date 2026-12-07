/**
 * fullscreen.mjs — fullscreen on and off for one element, quiet when the browser says no.
 *
 * createFullscreen({ element, doc }) → { supported, active, enter(), exit(), toggle(), sync(), onChange(cb) }
 *   element  what goes fullscreen (boot.mjs passes the stage that holds the canvas).
 *   doc      the document, for fullscreenElement / exitFullscreen (or the webkit-prefixed names Safari
 *            still uses). boot.mjs hands both in; this module reads no globals (C5).
 *
 *   supported   false when the element has no requestFullscreen (an old browser, or an iframe embedded
 *               without allowfullscreen); enter() then does nothing and resolves false.
 *   active      true while `element` is the fullscreen element; sync() re-reads it, and boot.mjs calls sync
 *               on `fullscreenchange`, so Esc or the browser's own exit are noticed.
 *   enter() / exit() / toggle() → Promise<boolean>: true when the request was made and accepted. A refusal
 *               (no user gesture, a permissions policy, a missing API) resolves false and is recorded in
 *               `lastError`; nothing throws and nothing is shown.
 *   onChange(cb) calls cb(active) whenever `active` changes.
 *   requests    how many requests were made (enter and exit), for the test hooks.
 */

export { createFullscreen };

function createFullscreen({ element, doc }) {
  const requestFn = element && (element.requestFullscreen || element.webkitRequestFullscreen);
  const exitFn = doc && (doc.exitFullscreen || doc.webkitExitFullscreen);
  const current = () => {
    try { return (doc && (doc.fullscreenElement || doc.webkitFullscreenElement)) || null; } catch { return null; }
  };
  const listeners = [];
  let active = Boolean(element) && current() === element;
  let lastError = null;
  let requests = 0;

  function sync() {
    const now = Boolean(element) && current() === element;
    if (now !== active) {
      active = now;
      for (const cb of listeners) { try { cb(active); } catch { /* a listener's bug is not ours to throw */ } }
    }
    return active;
  }

  async function call(fn, target) {
    if (typeof fn !== 'function') { lastError = 'the fullscreen API is not available here'; return false; }
    requests++;
    try {
      await fn.call(target);
      lastError = null;
      return true;
    } catch (err) {
      lastError = (err && err.message) || String(err);
      return false;
    } finally {
      sync();
    }
  }

  const enter = () => (sync() ? Promise.resolve(true) : call(requestFn, element));
  const exit = () => (sync() ? call(exitFn, doc) : Promise.resolve(true));
  return {
    get supported() { return typeof requestFn === 'function'; },
    get active() { return active; },
    get lastError() { return lastError; },
    get requests() { return requests; },
    enter,
    exit,
    toggle: () => (sync() ? exit() : enter()),
    sync,
    onChange(cb) { listeners.push(cb); },
  };
}
