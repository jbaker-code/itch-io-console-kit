/**
 * storage.mjs — the one place the shell keeps anything between visits (code-design C9, itch-io I4).
 *
 * createStorage({ backing, prefix }) → { get, set, remove, getJSON, setJSON, mode }
 *   backing   a function that returns a Storage-like object (getItem, setItem, removeItem). boot.mjs passes
 *             `() => window.localStorage`: inside itch's cross-origin iframe, with third-party storage
 *             blocked, merely reading `window.localStorage` throws, so the read itself happens in here,
 *             inside a try/catch.
 *   prefix    put before every key, e.g. "console-kit:one-hundred-squares:" (the caller picks it, C3).
 *
 *   get(key) → string | null       set(key, value) → true when the value reached real storage
 *   remove(key)                    getJSON(key, fallback) → parsed value, or fallback when absent or unreadable
 *   setJSON(key, value) → bool     mode → 'local' while real storage works, 'memory' after it has thrown
 *
 * Every call into `backing` is in try/catch. The first throw switches to 'memory' for good: values live in a
 * Map for the rest of the page's life and the game carries on. Every value written is also kept in the Map,
 * so after a fall-back the values written earlier in the visit are still there. Nothing here throws.
 */

export { createStorage };

function createStorage({ backing, prefix = '' }) {
  const memory = new Map();
  let store = null;
  let mode = 'local';

  const fallBack = () => { mode = 'memory'; store = null; };
  const real = () => {
    if (mode !== 'local') return null;
    if (store) return store;
    try {
      const s = backing();
      if (!s || typeof s.getItem !== 'function' || typeof s.setItem !== 'function') { fallBack(); return null; }
      store = s;
      return store;
    } catch {
      fallBack();
      return null;
    }
  };

  function get(key) {
    const k = prefix + key;
    const s = real();
    if (s) {
      try {
        const v = s.getItem(k);
        return v === null || v === undefined ? null : String(v);
      } catch { fallBack(); }
    }
    return memory.has(k) ? memory.get(k) : null;
  }

  function set(key, value) {
    const k = prefix + key;
    const text = String(value);
    memory.set(k, text);
    const s = real();
    if (!s) return false;
    try { s.setItem(k, text); return true; } catch { fallBack(); return false; }
  }

  function remove(key) {
    const k = prefix + key;
    memory.delete(k);
    const s = real();
    if (!s) return;
    try { s.removeItem(k); } catch { fallBack(); }
  }

  function getJSON(key, fallback) {
    const text = get(key);
    if (text === null) return fallback;
    try { return JSON.parse(text); } catch { return fallback; }
  }

  function setJSON(key, value) {
    let text;
    try { text = JSON.stringify(value); } catch { return false; }
    if (text === undefined) return false;
    return set(key, text);
  }

  return { get, set, remove, getJSON, setJSON, get mode() { return mode; } };
}
